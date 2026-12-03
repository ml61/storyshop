/**
 * Tracking & attribution.
 *  1. Every event is pushed to the merchant's own window.dataLayer in GA4 ecommerce format,
 *     so video-driven revenue shows up in the reports they already use (GA4 / GTM).
 *  2. Events are batched and written to Firestore (stores/{id}/events) for the Studio dashboard.
 *  3. Last-touch attribution: add_to_cart / purchase carry the last story the shopper engaged with.
 */
import { hasFirebase } from './env';
import { createDocuments } from './backend/rest';
import { readLocal, writeLocal } from './backend/local';
import type { CartLine, EventName, Product, TrackEvent } from './types';

export type TrackParams = Partial<Omit<TrackEvent, 'id' | 'name' | 'ts'>> & {
  product?: Product;
  qty?: number;
  lines?: CartLine[];
  storyTitle?: string;
};

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
  }
}

const GA4_NAME: Partial<Record<EventName, string>> = {
  story_open: 'video_start',
  video_complete: 'video_complete',
  product_click: 'select_item',
  add_to_cart: 'add_to_cart',
  begin_checkout: 'begin_checkout',
  purchase: 'purchase',
};

const ENGAGEMENT: EventName[] = ['story_open', 'story_view', 'product_click', 'live_join'];
const COMMERCE: EventName[] = ['add_to_cart', 'begin_checkout', 'purchase'];

export const uid = () =>
  (crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`).replace(/-/g, '').slice(0, 20);

function persistentId(storage: () => Storage, k: string): string {
  try {
    const s = storage();
    let v = s.getItem(k);
    if (!v) s.setItem(k, (v = uid()));
    return v;
  } catch {
    return uid();
  }
}

export class Analytics {
  readonly anonId = persistentId(() => localStorage, 'storyshop_anon');
  readonly sessionId = persistentId(() => sessionStorage, 'storyshop_session');
  currency = 'EUR';
  private queue: TrackEvent[] = [];
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(readonly storeId: string) {
    const flushNow = () => this.flush(true);
    addEventListener('pagehide', flushNow);
    document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flushNow());
  }

  track(name: EventName, params: TrackParams = {}): TrackEvent {
    const { product, qty, lines, storyTitle, ...fields } = params;
    if (fields.storyId && ENGAGEMENT.includes(name)) this.lastStory = fields.storyId;
    const ev: TrackEvent = {
      id: uid(),
      name,
      ts: Date.now(),
      storeId: this.storeId,
      sessionId: this.sessionId,
      anonId: this.anonId,
      page: location.pathname,
      ...(product ? { productId: product.id } : {}),
      ...fields,
      ...(COMMERCE.includes(name) ? { attributedStoryId: fields.storyId ?? this.lastStory, currency: this.currency } : {}),
    };
    this.pushDataLayer(ev, product, qty, lines, storyTitle);
    window.dispatchEvent(new CustomEvent('storyshop:event', { detail: ev }));
    this.queue.push(ev);
    if (this.queue.length >= 10 || name === 'purchase') this.flush();
    else this.timer ??= setTimeout(() => this.flush(), 2000);
    return ev;
  }

  get lastStory(): string | undefined {
    try {
      return sessionStorage.getItem('storyshop_last_story') ?? undefined;
    } catch {
      return undefined;
    }
  }
  set lastStory(id: string | undefined) {
    try {
      if (id) sessionStorage.setItem('storyshop_last_story', id);
    } catch {
      /* ignore */
    }
  }

  private pushDataLayer(ev: TrackEvent, product?: Product, qty = 1, lines?: CartLine[], storyTitle?: string) {
    const dl = (window.dataLayer ??= []);
    const items = lines
      ? lines.map((l) => this.ga4Item(l.product, l.qty, l.size, l.storyId))
      : product
        ? [this.ga4Item(product, qty, undefined, ev.storyId)]
        : undefined;
    if (items) dl.push({ ecommerce: null }); // GA4 best practice: clear previous ecommerce object
    dl.push({
      event: GA4_NAME[ev.name] ?? `storyshop_${ev.name}`,
      storyshop: {
        store_id: ev.storeId,
        embed_id: ev.embedId,
        story_id: ev.storyId,
        session_id: ev.sessionId,
        attributed_story_id: ev.attributedStoryId,
      },
      ...(ev.name === 'story_open' || ev.name === 'video_complete'
        ? { video_provider: 'storyshop', video_title: storyTitle ?? ev.storyId }
        : {}),
      ...(items
        ? { ecommerce: { currency: this.currency, value: ev.value, transaction_id: ev.orderId, items } }
        : {}),
    });
  }

  private ga4Item(p: Product, qty: number, size?: string, storyId?: string) {
    return {
      item_id: p.id,
      item_name: p.title,
      price: p.price,
      quantity: qty,
      item_variant: size,
      item_list_id: storyId ? `storyshop_${storyId}` : 'storyshop',
      item_list_name: 'Storyshop shoppable video',
    };
  }

  flush(unloading = false): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    if (!this.queue.length) return;
    const batch = this.queue.splice(0, this.queue.length);
    if (hasFirebase) {
      createDocuments(
        `stores/${this.storeId}/events`,
        batch.map(({ id, ...data }) => ({ id, data })),
        unloading,
      ).catch((err) => console.warn('[storyshop] event upload failed', err));
    } else {
      const all = readLocal<TrackEvent[]>(this.storeId, 'events', []);
      writeLocal(this.storeId, 'events', [...batch.reverse(), ...all].slice(0, 1000));
    }
  }
}
