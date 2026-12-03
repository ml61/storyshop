import { createContext, useContext, useSyncExternalStore } from 'react';
import type { Analytics } from '../analytics';
import type { CartBridge } from '../cart';
import type { ConfigSource } from '../store-config';
import type { EmbedConfig, Product, StoreConfig } from '../types';

export interface WidgetContext {
  store: StoreConfig;
  embed: EmbedConfig;
  analytics: Analytics;
  cart: CartBridge;
  source: ConfigSource;
}

export const Ctx = createContext<WidgetContext | null>(null);

export function useCtx(): WidgetContext {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('Storyshop context missing');
  return ctx;
}

export function useCart() {
  const { cart } = useCtx();
  return useSyncExternalStore(cart.subscribe, cart.getSnapshot);
}

const formatters = new Map<string, Intl.NumberFormat>();
export function useMoney() {
  const { store } = useCtx();
  const k = `${store.locale}:${store.currency}`;
  let f = formatters.get(k);
  if (!f) formatters.set(k, (f = new Intl.NumberFormat(store.locale, { style: 'currency', currency: store.currency })));
  return (n: number) => f.format(n);
}

export function productsById(store: StoreConfig, ids: string[]): Product[] {
  return ids.map((id) => store.products.find((p) => p.id === id)).filter((p): p is Product => Boolean(p));
}
