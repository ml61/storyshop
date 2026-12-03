/**
 * storyshop.js — the ONLY file a merchant adds to their <head>:
 *
 *   <script type="module" src="https://cdn…/sdk/storyshop.js" data-store="lumen" async></script>
 *   <div data-storyshop="party-stories"></div>
 *
 * Rules for this file: tiny (no React, no Firebase), never throws into the host page,
 * reserves space (no layout shift) and loads the heavy widget chunk only when a placeholder
 * scrolls near the viewport (IntersectionObserver).
 */
import { SDK_VERSION, hasFirebase } from './env';
import { Analytics, type TrackParams } from './analytics';
import { CartBridge } from './cart';
import { loadStore, type ConfigSource } from './store-config';
import type { CartAdapter, EventName, StoreConfig } from './types';

export interface StoryshopSettings {
  store: string;
  debug: boolean;
}

export interface StoryshopApi {
  version: string;
  store: string;
  backend: 'firestore' | 'local';
  timeline: { label: string; t: number }[];
  on(event: string, cb: (detail: unknown) => void): () => void;
  track(name: EventName, params?: TrackParams): void;
  setCartAdapter(adapter: CartAdapter): void;
  open(storyId?: string): Promise<void>;
  refresh(): void;
}

declare global {
  interface Window {
    Storyshop?: StoryshopApi;
    StoryshopConfig?: Partial<StoryshopSettings>;
  }
}

const PLACEHOLDER = '[data-storyshop]';
const timeline: { label: string; t: number }[] = [];

export function mark(label: string) {
  const entry = { label, t: Math.round(performance.now()) };
  timeline.push(entry);
  window.dispatchEvent(new CustomEvent('storyshop:timeline', { detail: entry }));
}

function readSettings(): StoryshopSettings {
  const scripts = Array.from(document.querySelectorAll<HTMLScriptElement>('script[src]'));
  const self =
    scripts.find((s) => s.src === import.meta.url) ?? scripts.find((s) => /\/storyshop\.js(\?|$)/.test(s.src));
  const global = window.StoryshopConfig ?? {};
  return {
    store: self?.dataset.store ?? global.store ?? 'lumen',
    debug: self?.dataset.debug != null || Boolean(global.debug) || new URLSearchParams(location.search).has('storyshop_debug'),
  };
}

function boot() {
  if (window.Storyshop?.version) return; // loaded twice → no-op
  mark('loader:start');

  const settings = readSettings();
  const analytics = new Analytics(settings.store);
  const cart = new CartBridge(analytics);

  let storeReq: Promise<{ store: StoreConfig; source: ConfigSource }> | null = null;
  const getStore = () =>
    (storeReq ??= loadStore(settings.store).then((r) => {
      analytics.currency = r.store.currency;
      mark(`config:${r.source}`);
      return r;
    }));
  const getWidgets = () => import('./ui/mount');

  const seen = new WeakSet<Element>();

  async function mountEl(el: HTMLElement) {
    const embedId = el.dataset.storyshop!;
    try {
      mark(`in-view:${embedId}`);
      const [widgets, { store, source }] = await Promise.all([getWidgets(), getStore()]);
      mark('widget-chunk:loaded');
      const embed = store.embeds[embedId];
      if (!embed) throw new Error(`Unknown embed "${embedId}" for store "${store.id}"`);
      widgets.mount(el, { store, embed, analytics, cart, source });
      mark(`rendered:${embedId}`);
    } catch (err) {
      console.warn('[storyshop] widget failed; collapsing placeholder', err);
      el.style.minHeight = '';
      analytics.track('sdk_error', { embedId, meta: String(err).slice(0, 200) });
    }
  }

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        void mountEl(e.target as HTMLElement);
      }
    },
    { rootMargin: '300px 0px' }, // start loading a bit before it's visible
  );

  function scan(root: ParentNode = document) {
    root.querySelectorAll<HTMLElement>(PLACEHOLDER).forEach((el) => {
      if (seen.has(el)) return;
      seen.add(el);
      if (!el.style.minHeight) el.style.minHeight = el.dataset.height ?? '420px'; // reserve space → CLS 0
      el.style.display ||= 'block';
      io.observe(el);
    });
  }

  /** Remote placements: vendor-side config decides where widgets go (no merchant code change). */
  async function applyPlacements() {
    const { store } = await getStore();
    for (const embed of Object.values(store.embeds)) {
      const p = embed.placement;
      if (!p || document.querySelector(`[data-storyshop="${embed.id}"]`)) continue;
      if (p.path && !new RegExp(p.path).test(location.pathname)) continue;
      const anchor = p.selectors.map((s) => document.querySelector(s)).find(Boolean);
      if (!anchor) continue;
      const el = document.createElement('div');
      el.dataset.storyshop = embed.id;
      // Own stacking context + background so host scroll effects (sticky/fixed heroes) can't bleed through.
      el.style.cssText = 'display:block;position:relative;z-index:2;background:#fff;padding:40px 0;';
      anchor.insertAdjacentElement(p.position, el);
      mark(`placed:${embed.id}`);
    }
    scan();
  }

  const api: StoryshopApi = {
    version: SDK_VERSION,
    store: settings.store,
    backend: hasFirebase ? 'firestore' : 'local',
    timeline,
    on(event, cb) {
      const h = (e: Event) => cb((e as CustomEvent).detail);
      addEventListener(`storyshop:${event}`, h);
      return () => removeEventListener(`storyshop:${event}`, h);
    },
    track: (name, params) => void analytics.track(name, params),
    setCartAdapter: (adapter) => cart.setAdapter(adapter),
    async open(storyId) {
      const [widgets, { store, source }] = await Promise.all([getWidgets(), getStore()]);
      const embed = Object.values(store.embeds).find((e) => e.type === 'stories')!;
      widgets.openStory({ store, embed, analytics, cart, source }, storyId);
    },
    refresh: () => scan(),
  };
  window.Storyshop = api;
  dispatchEvent(new CustomEvent('storyshop:ready', { detail: api }));

  const start = () => {
    scan();
    if (!document.querySelector(PLACEHOLDER)) {
      // No placeholders on the page: check remote placements when the browser is idle.
      (window.requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 200)))(() => void applyPlacements());
    }
    // SPA support: pick up placeholders rendered later by React/Vue/etc.
    new MutationObserver((muts) => {
      if (muts.some((m) => m.addedNodes.length)) scan();
    }).observe(document.body, { childList: true, subtree: true });
    mark('loader:ready');
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();

  if (settings.debug) void import('./debug/inspector').then((m) => m.startInspector(api));
}

try {
  boot();
} catch (err) {
  console.warn('[storyshop] boot failed', err); // never break the merchant's page
}
