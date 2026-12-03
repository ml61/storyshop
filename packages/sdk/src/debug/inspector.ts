/**
 * Storyshop inspector — enabled with data-debug on the script tag or ?storyshop_debug.
 * Shows the loader timeline, what the SDK downloaded (and when), and the analytics events
 * being pushed into the host's dataLayer. Vanilla DOM in its own shadow root, lazy chunk.
 */
import type { StoryshopApi } from '../loader';
import type { TrackEvent } from '../types';

const GA4: Record<string, string> = {
  story_open: 'video_start',
  video_complete: 'video_complete',
  product_click: 'select_item',
  add_to_cart: 'add_to_cart',
  begin_checkout: 'begin_checkout',
  purchase: 'purchase',
};

const CSS = `
:host{all:initial}
.box{position:fixed;right:16px;bottom:16px;z-index:2147483001;width:340px;max-height:52vh;display:flex;flex-direction:column;
  font:12px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;color:#e8e8e8;background:rgba(17,17,20,.94);
  border:1px solid rgba(255,255,255,.12);border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.45);backdrop-filter:blur(10px);overflow:hidden}
.box.min{width:auto}
.box.min .body{display:none}
header{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid rgba(255,255,255,.08);cursor:pointer;user-select:none}
header b{color:#fff;font:700 12px system-ui,sans-serif}
.tag{padding:1px 6px;border-radius:5px;background:#2b2b30;color:#bbb;font-size:11px}
.tag.ok{background:#12391f;color:#6ee7a0}
.body{overflow:auto;padding:4px 12px 12px}
h4{margin:10px 0 4px;font:700 10px system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#8b8b93}
.row{display:flex;justify-content:space-between;gap:8px;padding:2px 0;border-bottom:1px dashed rgba(255,255,255,.05)}
.row span:last-child{color:#9aa0a6;white-space:nowrap}
.ev{padding:4px 0;border-bottom:1px dashed rgba(255,255,255,.06);animation:in .3s}
.ev b{color:#ffb4c8}.ev i{color:#7dd3fc;font-style:normal}.ev small{display:block;color:#8b8b93}
@keyframes in{from{background:rgba(255,180,200,.15)}}
`;

export function startInspector(api: StoryshopApi) {
  const host = document.createElement('div');
  host.id = 'storyshop-inspector';
  document.body.appendChild(host);
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${CSS}</style>
    <div class="box">
      <header><b>Storyshop inspector</b><span class="tag">v${api.version}</span><span class="tag">store: ${api.store}</span>
        <span class="tag ${api.backend === 'firestore' ? 'ok' : ''}">${api.backend}</span></header>
      <div class="body">
        <h4>Loader timeline (ms since navigation)</h4><div id="tl"></div>
        <h4>SDK network (lazy chunks load on scroll)</h4><div id="net"></div>
        <h4>Events → dataLayer (<span id="dl">0</span> pushes)</h4><div id="ev"></div>
      </div>
    </div>`;
  const $ = (id: string) => root.getElementById(id)!;
  const box = root.querySelector('.box')!;
  root.querySelector('header')!.addEventListener('click', () => box.classList.toggle('min'));

  const row = (a: string, b: string) => `<div class="row"><span>${a}</span><span>${b}</span></div>`;
  const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);

  const renderTimeline = () => ($('tl').innerHTML = api.timeline.map((e) => row(esc(e.label), `${e.t} ms`)).join(''));
  const sdkBase = new URL('../', import.meta.url).href; // this chunk lives in /sdk/chunks/
  const renderNet = () => {
    const entries = performance
      .getEntriesByType('resource')
      .filter((e) => e.name.startsWith(sdkBase) || e.name.includes('firestore.googleapis.com')) as PerformanceResourceTiming[];
    $('net').innerHTML = entries
      .slice(-12)
      .map((e) => {
        const name = e.name.includes('firestore') ? `firestore ${new URL(e.name).pathname.split('/').slice(-2).join('/')}` : e.name.split('/').pop()!.split('?')[0];
        const kb = e.encodedBodySize ? `${(e.encodedBodySize / 1024).toFixed(1)} KB` : '—';
        return row(esc(name.slice(0, 34)), `${kb} @${Math.round(e.startTime)}ms`);
      })
      .join('');
    $('dl').textContent = String(window.dataLayer?.length ?? 0);
  };

  addEventListener('storyshop:timeline', renderTimeline);
  addEventListener('storyshop:event', (e) => {
    const ev = (e as CustomEvent<TrackEvent>).detail;
    const el = document.createElement('div');
    el.className = 'ev';
    const ga = GA4[ev.name] ?? `storyshop_${ev.name}`;
    const extra = [ev.storyId && `story=${ev.storyId}`, ev.productId && `product=${ev.productId}`, ev.value != null && `value=${ev.value}`, ev.attributedStoryId && `attributed=${ev.attributedStoryId}`]
      .filter(Boolean)
      .join(' ');
    el.innerHTML = `<b>${esc(ev.name)}</b> → <i>${esc(ga)}</i><small>${esc(extra || ev.embedId || '')}</small>`;
    $('ev').prepend(el);
    while ($('ev').children.length > 14) $('ev').lastElementChild!.remove();
    renderNet();
  });
  renderTimeline();
  renderNet();
  setInterval(renderNet, 1500);
}
