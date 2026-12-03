/**
 * The MERCHANT's code (a stand-in for a Shopify/Tiendanube/SFCC theme).
 * Shows the integration contract: plug the merchant's cart into Storyshop with setCartAdapter,
 * listen to storyshop:* events, and open stories programmatically.
 */
import './store.css';
import { catalogs } from '@storyshop/sdk/catalog';
import type { CartAdapter, CartLine, Product } from '@storyshop/sdk/types';

interface StoryshopLike {
  setCartAdapter(a: CartAdapter): void;
  open(storyId?: string): Promise<void>;
}
type HostLine = { key: string; product: Product; size?: string; qty: number; viaStory?: string };

const store = catalogs.lumen;
const money = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const lines: HostLine[] = [];

const storyFor = (productId: string) => store.stories.find((s) => s.productIds.includes(productId));
const storyTitle = (id?: string) => store.stories.find((s) => s.id === id)?.title ?? (id === 'live' ? 'Live show' : undefined);

function withStoryshop(cb: (ss: StoryshopLike) => void) {
  const w = window as unknown as { Storyshop?: StoryshopLike };
  if (w.Storyshop) cb(w.Storyshop);
  else addEventListener('storyshop:ready', () => cb(w.Storyshop!), { once: true });
}

// ---- Merchant cart ------------------------------------------------------------------------------
function addLine(product: Product, size: string | undefined, qty: number, viaStory?: string) {
  const key = `${product.id}:${size ?? ''}`;
  const existing = lines.find((l) => l.key === key);
  if (existing) existing.qty += qty;
  else lines.push({ key, product, size, qty, viaStory });
  renderCart();
}

function renderCart() {
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const badge = $('bag-count');
  badge.hidden = count === 0;
  badge.textContent = String(count);
  badge.classList.remove('bump');
  void badge.offsetWidth;
  badge.classList.add('bump');

  $('lines').innerHTML = lines.length
    ? lines
        .map(
          (l) => `<li>
        <img src="${l.product.image}" alt="" />
        <div><b>${l.product.title}</b><small>${l.size ? `Size ${l.size} · ` : ''}Qty ${l.qty}</small>
        ${l.viaStory ? `<span class="via">▶ via video: ${storyTitle(l.viaStory) ?? l.viaStory}</span>` : ''}</div>
        <b>${money.format(l.product.price * l.qty)}</b></li>`,
        )
        .join('')
    : '<li class="empty">Your bag is empty.</li>';
  const total = lines.reduce((n, l) => n + l.qty * l.product.price, 0);
  const fromVideo = lines.filter((l) => l.viaStory).reduce((n, l) => n + l.qty * l.product.price, 0);
  $('subtotal').textContent = money.format(total);
  $('video-rev').textContent = fromVideo ? `${money.format(fromVideo)} of this bag came from shoppable video` : '';
}

function toast(msg: string) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout((t as unknown as { _t?: number })._t);
  (t as unknown as { _t?: number })._t = window.setTimeout(() => t.classList.remove('show'), 2600);
}

const drawer = $('drawer');
const openDrawer = (open: boolean) => drawer.setAttribute('aria-hidden', String(!open));
$('bag-btn').addEventListener('click', () => openDrawer(true));
$('drawer-close').addEventListener('click', () => openDrawer(false));
drawer.addEventListener('click', (e) => e.target === drawer && openDrawer(false));
$('host-checkout').addEventListener('click', () => toast('Demo store: host checkout is out of scope.'));

// ---- Product grid (merchant-rendered) -------------------------------------------------------------
$('grid').innerHTML = store.products
  .slice(0, 8)
  .map((p) => {
    const story = storyFor(p.id);
    return `<article class="card">
      <div class="card__media"><img src="${p.image}" alt="${p.title}" loading="lazy" />
        ${story ? `<button class="card__watch" data-story="${story.id}">▶ See it styled</button>` : ''}
      </div>
      <h3>${p.title}</h3>
      <p>${money.format(p.price)} ${p.compareAt ? `<s>${money.format(p.compareAt)}</s>` : ''}</p>
      <button class="btn btn--sm" data-add="${p.id}">Add to bag</button>
    </article>`;
  })
  .join('');

$('grid').addEventListener('click', (e) => {
  const el = e.target as HTMLElement;
  const add = el.closest<HTMLElement>('[data-add]')?.dataset.add;
  const watch = el.closest<HTMLElement>('[data-story]')?.dataset.story;
  if (add) {
    const p = store.products.find((x) => x.id === add)!;
    addLine(p, p.sizes?.[1] ?? p.sizes?.[0], 1);
    toast(`Added ${p.title}`);
  }
  if (watch) withStoryshop((ss) => void ss.open(watch));
});
$('watch-btn').addEventListener('click', () => withStoryshop((ss) => void ss.open()));

// ---- Storyshop integration ---------------------------------------------------------------------
withStoryshop((ss) => {
  // 1) Plug our cart into the SDK. Anything added inside a video lands in OUR bag.
  ss.setCartAdapter({
    name: 'lumen-cart',
    async add(line: CartLine) {
      addLine(line.product, line.size, line.qty, line.storyId);
      return { count: lines.reduce((n, l) => n + l.qty, 0) };
    },
    checkout: () => 'in-video', // let shoppers pay without leaving the video (express checkout)
  });
});

// 2) React to SDK events (could equally be a GTM trigger on the dataLayer).
addEventListener('storyshop:add_to_cart', (e) => {
  const d = (e as CustomEvent<CartLine>).detail;
  toast(`Added from video: ${d.product.title}`);
});
addEventListener('storyshop:purchase', (e) => {
  const d = (e as CustomEvent<{ orderId: string; value: number }>).detail;
  lines.splice(0, lines.length);
  renderCart();
  toast(`Order ${d.orderId} placed inside the video · ${money.format(d.value)}`);
});

renderCart();
