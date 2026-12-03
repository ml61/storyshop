/**
 * In-video commerce: product sheet, cart, express checkout, success.
 * Everything happens on top of the playing video: the shopper never loses the moment.
 */
import { useRef, useState } from 'react';
import type { Product } from '../types';
import { useCart, useCtx, useMoney } from './context';
import { IconBag, IconCheck } from './icons';

export type Sheet =
  | null
  | { kind: 'product'; product: Product }
  | { kind: 'list'; products: Product[] }
  | { kind: 'cart' }
  | { kind: 'checkout' }
  | { kind: 'success'; orderId: string; total: number };

export function useCommerce(storyId: string) {
  const { store, cart, analytics, embed } = useCtx();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const flash = (msg: string) => {
    setToast(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 1800);
  };

  const add = async (product: Product, size?: string) => {
    const synced = await cart.add(store, { product, size, qty: 1, storyId }, embed.id);
    flash(synced ? 'Added to cart' : 'Saved in video cart');
  };

  const openProduct = (product: Product) => {
    analytics.track('product_click', { product, storyId, embedId: embed.id });
    setSheet({ kind: 'product', product });
  };

  const quickAdd = (product: Product) => (product.sizes?.length ? openProduct(product) : void add(product));

  const checkout = async () => {
    const mode = await cart.checkout(store);
    if (mode === 'in-video') setSheet({ kind: 'checkout' });
  };

  return { sheet, setSheet, toast, add, openProduct, quickAdd, checkout, storyId };
}

export type Commerce = ReturnType<typeof useCommerce>;

export function CartButton({ c }: { c: Commerce }) {
  const lines = useCart();
  const count = lines.reduce((n, l) => n + l.qty, 0);
  return (
    <button type="button" className="ss-icon" aria-label={`Cart, ${count} items`} onClick={() => c.setSheet({ kind: 'cart' })}>
      <IconBag />
      {count > 0 && (
        <span key={count} className="ss-count">
          {count}
        </span>
      )}
    </button>
  );
}

export function Toast({ c }: { c: Commerce }) {
  if (!c.toast) return null;
  return (
    <div className="ss-toast" role="status">
      <IconCheck /> {c.toast}
    </div>
  );
}

export function ProductChip({ product, c }: { product: Product; c: Commerce }) {
  const money = useMoney();
  return (
    <div className="ss-chip" role="button" tabIndex={0} onClick={() => c.openProduct(product)} onKeyDown={(e) => e.key === 'Enter' && c.openProduct(product)}>
      <img src={product.image} alt="" />
      <span className="ss-chip__text">
        <b>{product.title}</b>
        <span>
          {money(product.price)} {product.compareAt && <s>{money(product.compareAt)}</s>}
        </span>
      </span>
      <button
        type="button"
        className="ss-chip__add"
        aria-label={`Add ${product.title} to cart`}
        onClick={(e) => {
          e.stopPropagation();
          c.quickAdd(product);
        }}
      >
        +
      </button>
    </div>
  );
}

export function Sheets({ c, storyTitle }: { c: Commerce; storyTitle?: string }) {
  const { sheet, setSheet } = c;
  if (!sheet) return null;
  return (
    <div className="ss-sheet-backdrop" onClick={() => setSheet(null)}>
      <div className="ss-sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="ss-sheet__grab" />
        {sheet.kind === 'product' && <ProductPanel product={sheet.product} c={c} />}
        {sheet.kind === 'list' && <ListPanel products={sheet.products} c={c} />}
        {sheet.kind === 'cart' && <CartPanel c={c} />}
        {sheet.kind === 'checkout' && <CheckoutPanel c={c} />}
        {sheet.kind === 'success' && <SuccessPanel orderId={sheet.orderId} total={sheet.total} storyTitle={storyTitle} c={c} />}
      </div>
    </div>
  );
}

function ProductPanel({ product, c }: { product: Product; c: Commerce }) {
  const money = useMoney();
  const [size, setSize] = useState<string | undefined>(product.sizes?.length === 1 ? product.sizes[0] : undefined);
  const [busy, setBusy] = useState(false);
  const needsSize = Boolean(product.sizes?.length) && !size;

  const add = async (thenCheckout: boolean) => {
    setBusy(true);
    await c.add(product, size);
    setBusy(false);
    if (thenCheckout) await c.checkout();
    else c.setSheet(null);
  };

  return (
    <div>
      <div className="ss-product">
        <img src={product.image} alt={product.title} />
        <div>
          <h3>{product.title}</h3>
          <p className="ss-price">
            {money(product.price)} {product.compareAt && <s>{money(product.compareAt)}</s>}
          </p>
          <p className="ss-note">Free returns · Ships in 24h</p>
          {product.url && (
            <a className="ss-link" href={product.url} target="_blank" rel="noreferrer">
              Full details ↗
            </a>
          )}
        </div>
      </div>
      {product.sizes?.length ? (
        <div className="ss-sizes" role="group" aria-label="Size">
          {product.sizes.map((s) => (
            <button type="button" key={s} className="ss-size" aria-pressed={size === s} onClick={() => setSize(s)}>
              {s}
            </button>
          ))}
        </div>
      ) : null}
      <div className="ss-actions">
        <button type="button" className="ss-cta ss-cta--ghost" disabled={needsSize || busy} onClick={() => add(false)}>
          {needsSize ? 'Pick a size' : 'Add to cart'}
        </button>
        <button type="button" className="ss-cta" disabled={needsSize || busy} onClick={() => add(true)}>
          Buy now
        </button>
      </div>
    </div>
  );
}

function ListPanel({ products, c }: { products: Product[]; c: Commerce }) {
  return (
    <div>
      <h3 className="ss-sheet__title">Products in this show</h3>
      <div className="ss-list">
        {products.map((p) => (
          <ProductChip key={p.id} product={p} c={c} />
        ))}
      </div>
    </div>
  );
}

function CartPanel({ c }: { c: Commerce }) {
  const { cart } = useCtx();
  const lines = useCart();
  const money = useMoney();
  if (!lines.length)
    return (
      <div className="ss-empty">
        <IconBag />
        <p>Your cart is empty. Tap + on any product in the video.</p>
      </div>
    );
  return (
    <div>
      <h3 className="ss-sheet__title">Your cart</h3>
      <ul className="ss-lines">
        {lines.map((l) => (
          <li key={l.product.id + (l.size ?? '')}>
            <img src={l.product.image} alt="" />
            <span>
              <b>{l.product.title}</b>
              <small>
                {l.size ? `Size ${l.size} · ` : ''}Qty {l.qty}
              </small>
            </span>
            <b>{money(l.product.price * l.qty)}</b>
          </li>
        ))}
      </ul>
      <div className="ss-total">
        <span>Subtotal</span>
        <b>{money(cart.total())}</b>
      </div>
      <div className="ss-actions">
        <button type="button" className="ss-cta ss-cta--ghost" onClick={() => c.setSheet(null)}>
          Keep watching
        </button>
        <button type="button" className="ss-cta" onClick={() => void c.checkout()}>
          Checkout
        </button>
      </div>
    </div>
  );
}

function CheckoutPanel({ c }: { c: Commerce }) {
  const { cart } = useCtx();
  const money = useMoney();
  const [paying, setPaying] = useState(false);
  const total = cart.total();

  const pay = () => {
    setPaying(true);
    setTimeout(() => {
      const orderId = `SS-${Math.floor(10000 + Math.random() * 89999)}`;
      const value = cart.completeOrder(orderId);
      c.setSheet({ kind: 'success', orderId, total: value });
    }, 1100);
  };

  return (
    <div>
      <h3 className="ss-sheet__title">Express checkout</h3>
      <div className="ss-summary">
        <div><span>Items</span><b>{cart.count()}</b></div>
        <div><span>Subtotal</span><b>{money(total)}</b></div>
        <div><span>Shipping</span><b>Free</b></div>
        <div className="ss-summary__total"><span>Total</span><b>{money(total)}</b></div>
      </div>
      <p className="ss-note">Demo checkout: no real payment is taken.</p>
      <button type="button" className="ss-cta ss-cta--dark ss-cta--block" disabled={paying} onClick={pay}>
        {paying ? <span className="ss-spinner" /> : `Pay ${money(total)}`}
      </button>
    </div>
  );
}

function SuccessPanel({ orderId, total, storyTitle, c }: { orderId: string; total: number; storyTitle?: string; c: Commerce }) {
  const money = useMoney();
  return (
    <div className="ss-success">
      <div className="ss-success__icon">
        <IconCheck />
      </div>
      <h3>Order {orderId} confirmed</h3>
      <p>
        {money(total)} · attributed to <b>{storyTitle ?? c.storyId}</b>
      </p>
      <p className="ss-note">You never left the video.</p>
      <button type="button" className="ss-cta ss-cta--block" onClick={() => c.setSheet(null)}>
        Keep watching
      </button>
    </div>
  );
}
