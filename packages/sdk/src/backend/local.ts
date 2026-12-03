/**
 * Offline fallback transport: localStorage + BroadcastChannel.
 * Same-origin tabs (demo store ⇄ Studio) see each other's live state, chat and events in real time,
 * so the demo still works with no network / no Firebase config.
 */
export type LocalKey = 'state' | 'chat' | 'viewers' | 'events';

const key = (storeId: string, k: LocalKey) => `storyshop:${storeId}:${k}`;

export function readLocal<T>(storeId: string, k: LocalKey, fallback: T): T {
  try {
    const raw = localStorage.getItem(key(storeId, k));
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const channels = new Map<string, BroadcastChannel>();
export function channel(storeId: string): BroadcastChannel {
  let ch = channels.get(storeId);
  if (!ch) {
    ch = new BroadcastChannel(`storyshop:${storeId}`);
    channels.set(storeId, ch);
  }
  return ch;
}

export function writeLocal(storeId: string, k: LocalKey, value: unknown): void {
  try {
    localStorage.setItem(key(storeId, k), JSON.stringify(value));
  } catch {
    /* quota / private mode: ignore */
  }
  channel(storeId).postMessage({ k });
  // BroadcastChannel does not deliver to the sender tab; notify same-tab listeners too.
  window.dispatchEvent(new CustomEvent(`storyshop-local:${storeId}`, { detail: { k } }));
}

export function onLocal(storeId: string, cb: (k: LocalKey) => void): () => void {
  const ch = channel(storeId);
  const onMsg = (e: MessageEvent<{ k: LocalKey }>) => cb(e.data.k);
  const onSame = (e: Event) => cb((e as CustomEvent<{ k: LocalKey }>).detail.k);
  ch.addEventListener('message', onMsg);
  window.addEventListener(`storyshop-local:${storeId}`, onSame);
  return () => {
    ch.removeEventListener('message', onMsg);
    window.removeEventListener(`storyshop-local:${storeId}`, onSame);
  };
}
