/** Offline backend: same contract as Firestore, synced between same-origin tabs. */
import { catalogs, defaultLive } from '../catalog';
import type { ChatMessage, LiveState, TrackEvent } from '../types';
import { PRESENCE_TTL_MS, type LiveBackend } from './live';
import { onLocal, readLocal, writeLocal, type LocalKey } from './local';

export function createLocalBackend(storeId: string): LiveBackend {
  const store = catalogs[storeId] ?? catalogs.lumen;
  const state = () => ({ ...defaultLive(store), ...readLocal<Partial<LiveState>>(storeId, 'state', {}) });
  const chat = () => readLocal<ChatMessage[]>(storeId, 'chat', []);
  const viewers = () => readLocal<Record<string, number>>(storeId, 'viewers', {});

  const sub = <T>(k: LocalKey, read: () => T, cb: (v: T) => void) => {
    cb(read());
    return onLocal(storeId, (changed) => changed === k && cb(read()));
  };

  return {
    kind: 'local',
    onState: (cb) => sub('state', state, cb),
    onChat: (cb) => sub('chat', chat, cb),
    onViewers(cb) {
      const count = () => Object.values(viewers()).filter((t) => t > Date.now() - PRESENCE_TTL_MS).length;
      const unsub = sub('viewers', count, cb);
      const t = setInterval(() => cb(count()), 10_000);
      return () => {
        unsub();
        clearInterval(t);
      };
    },
    async sendChat(msg) {
      const m: ChatMessage = { ...msg, id: Math.random().toString(36).slice(2), ts: Date.now() };
      writeLocal(storeId, 'chat', [...chat(), m].slice(-30));
    },
    async sendHeart() {
      writeLocal(storeId, 'state', { ...state(), hearts: state().hearts + 1 });
    },
    join(anonId) {
      const beat = () => writeLocal(storeId, 'viewers', { ...viewers(), [anonId]: Date.now() });
      beat();
      const t = setInterval(beat, 15_000);
      return () => {
        clearInterval(t);
        const { [anonId]: _gone, ...rest } = viewers();
        writeLocal(storeId, 'viewers', rest);
      };
    },
    async setState(patch) {
      writeLocal(storeId, 'state', { ...state(), ...patch });
    },
    onEvents: (cb) => sub('events', () => readLocal<TrackEvent[]>(storeId, 'events', []), cb),
    async getStore() {
      return null;
    },
    async saveStore(_store, live) {
      writeLocal(storeId, 'state', live);
    },
    async clear(what) {
      writeLocal(storeId, what, what === 'viewers' ? {} : []);
    },
  };
}
