import { hasFirebase } from './env';
import { getDocument } from './backend/rest';
import type { StoreConfig } from './types';

export type ConfigSource = 'firestore' | 'bundled';

/**
 * One request → everything a widget needs (products, stories, embeds are denormalised into stores/{id}).
 * If Firestore is slow, down or not configured, fall back to the bundled catalog so the
 * merchant's page never shows a broken widget.
 */
export async function loadStore(storeId: string): Promise<{ store: StoreConfig; source: ConfigSource }> {
  if (hasFirebase) {
    try {
      const store = await getDocument<StoreConfig>(`stores/${storeId}`);
      if (store?.embeds) return { store, source: 'firestore' };
    } catch (err) {
      console.warn('[storyshop] config fetch failed, using bundled fallback', err);
    }
  }
  const { catalogs } = await import('./catalog');
  return { store: catalogs[storeId] ?? catalogs.lumen, source: 'bundled' };
}
