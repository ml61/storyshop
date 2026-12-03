/**
 * Realtime backend contract, shared by the SDK live player and the Studio.
 * Two implementations behind one interface:
 *   - live-firebase.ts : Firestore onSnapshot listeners (production path)
 *   - live-local.ts    : BroadcastChannel + localStorage (offline / no-config fallback)
 * Both are code-split: nothing here is loaded until the live widget is actually on screen.
 */
import { hasFirebase } from '../env';
import type { ChatMessage, LiveState, StoreConfig, TrackEvent } from '../types';

export type Unsub = () => void;

export interface LiveBackend {
  kind: 'firestore' | 'local';
  // Shopper side
  onState(cb: (s: LiveState) => void): Unsub;
  onChat(cb: (msgs: ChatMessage[]) => void): Unsub;
  onViewers(cb: (n: number) => void): Unsub;
  sendChat(msg: Pick<ChatMessage, 'name' | 'text' | 'role'>): Promise<void>;
  sendHeart(): Promise<void>;
  /** Presence heartbeat. Returns `leave`. */
  join(anonId: string): Unsub;
  // Studio side
  setState(patch: Partial<LiveState>): Promise<void>;
  onEvents(cb: (events: TrackEvent[]) => void): Unsub;
  getStore(): Promise<StoreConfig | null>;
  saveStore(store: StoreConfig, live: LiveState): Promise<void>;
  clear(what: 'chat' | 'events' | 'viewers'): Promise<void>;
}

export const PRESENCE_TTL_MS = 45_000;

const cache = new Map<string, Promise<LiveBackend>>();

export function getLiveBackend(storeId: string): Promise<LiveBackend> {
  let b = cache.get(storeId);
  if (!b) {
    b = hasFirebase
      ? import('./live-firebase').then((m) => m.createFirebaseBackend(storeId))
      : import('./live-local').then((m) => m.createLocalBackend(storeId));
    cache.set(storeId, b);
  }
  return b;
}
