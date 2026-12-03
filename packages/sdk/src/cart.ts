/**
 * Cart bridge: the SDK never owns the merchant's cart. It talks to it through an adapter.
 * Built-in adapters per platform (Shopify Ajax API, SFCC/SFRA Cart-AddProduct), or the merchant
 * plugs in their own with Storyshop.setCartAdapter(). Every add emits `storyshop:add_to_cart`.
 */
import type { Analytics } from './analytics';
import type { CartAdapter, CartLine, StoreConfig } from './types';

const demoAdapter: CartAdapter = {
  name: 'demo',
  async add() {
    /* host listens to the storyshop:add_to_cart DOM event */
  },
  checkout: () => 'in-video',
};

function shopifyAdapter(): CartAdapter {
  return {
    name: 'shopify',
    async add(line) {
      const id = line.product.variants?.[line.size ?? 'default'] ?? line.product.id;
      const res = await fetch('/cart/add.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: [{ id: Number(id), quantity: line.qty, properties: { _storyshop_story: line.storyId } }],
        }),
      });
      if (!res.ok) throw new Error(`Shopify cart/add ${res.status}`);
      const cart = (await (await fetch('/cart.js')).json()) as { item_count: number };
      return { count: cart.item_count };
    },
    checkout() {
      location.href = '/checkout';
      return 'redirect';
    },
  };
}

function sfccAdapter(store: StoreConfig): CartAdapter {
  return {
    name: 'sfcc',
    async add(line) {
      const url =
        store.addToCartUrl ?? document.querySelector<HTMLInputElement>('.add-to-cart-url')?.value ?? null;
      if (!url) throw new Error('SFCC add-to-cart URL not found');
      const pid = line.product.variants?.[line.size ?? 'default'] ?? line.product.id;
      const res = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
        body: new URLSearchParams({ pid, quantity: String(line.qty), options: '[]', productSet: 'false' }),
      });
      const json = (await res.json()) as { error?: boolean; message?: string; quantityTotal?: number };
      if (!res.ok || json.error) throw new Error(json.message ?? `SFCC ${res.status}`);
      // Refresh the storefront's own mini-cart badge the way SFRA themes do.
      const jq = (window as unknown as { jQuery?: (s: string) => { trigger(e: string, d: unknown): void } }).jQuery;
      if (jq) jq('.minicart').trigger('count:update', json);
      else document.querySelectorAll('.minicart-quantity').forEach((n) => (n.textContent = String(json.quantityTotal)));
      return { count: json.quantityTotal };
    },
    checkout() {
      location.href = store.checkoutUrl ?? '/cart';
      return 'redirect';
    },
  };
}

export function builtInAdapter(store: StoreConfig): CartAdapter {
  switch (store.platform) {
    case 'shopify':
      return shopifyAdapter();
    case 'sfcc':
      return sfccAdapter(store);
    // Tiendanube: same event contract; the theme's cart is updated by the host listener (TODO native adapter).
    default:
      return demoAdapter;
  }
}

type Listener = () => void;

export class CartBridge {
  lines: CartLine[] = [];
  private custom: CartAdapter | null = null;
  private listeners = new Set<Listener>();

  constructor(private analytics: Analytics) {}

  setAdapter(adapter: CartAdapter) {
    this.custom = adapter;
  }

  adapter(store: StoreConfig): CartAdapter {
    return this.custom ?? builtInAdapter(store);
  }

  subscribe = (fn: Listener) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getSnapshot = () => this.lines;

  private set(lines: CartLine[]) {
    this.lines = lines;
    this.listeners.forEach((l) => l());
  }

  count() {
    return this.lines.reduce((n, l) => n + l.qty, 0);
  }
  total() {
    return this.lines.reduce((n, l) => n + l.qty * l.product.price, 0);
  }

  /** Returns false when the platform cart rejected the item (the line is still kept in the SDK cart). */
  async add(store: StoreConfig, line: CartLine, embedId?: string): Promise<boolean> {
    let synced = true;
    try {
      await this.adapter(store).add(line);
    } catch (err) {
      synced = false;
      console.warn('[storyshop] platform cart rejected the item; keeping it in the SDK cart', err);
      this.analytics.track('sdk_error', { meta: `cart:${String(err)}`.slice(0, 200) });
    }
    const same = this.lines.find((l) => l.product.id === line.product.id && l.size === line.size);
    this.set(
      same
        ? this.lines.map((l) => (l === same ? { ...l, qty: l.qty + line.qty } : l))
        : [...this.lines, line],
    );
    this.analytics.track('add_to_cart', {
      product: line.product,
      qty: line.qty,
      value: line.product.price * line.qty,
      storyId: line.storyId,
      embedId,
    });
    window.dispatchEvent(new CustomEvent('storyshop:add_to_cart', { detail: { ...line, synced } }));
    return synced;
  }

  async checkout(store: StoreConfig): Promise<'in-video' | 'redirect'> {
    this.analytics.track('begin_checkout', { lines: this.lines, value: this.total() });
    return (await this.adapter(store).checkout?.(this.lines)) ?? 'in-video';
  }

  completeOrder(orderId: string) {
    const value = Math.round(this.total() * 100) / 100;
    const ev = this.analytics.track('purchase', { lines: this.lines, value, orderId });
    window.dispatchEvent(new CustomEvent('storyshop:purchase', { detail: { orderId, value, lines: this.lines, attributedStoryId: ev.attributedStoryId } }));
    this.set([]);
    return value;
  }
}
