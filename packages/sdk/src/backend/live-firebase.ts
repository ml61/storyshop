/**
 * Firestore realtime backend.
 *
 * Data model (all under stores/{storeId}):
 *   (doc)            stores/{storeId}            StoreConfig: products, stories, embeds (one read per widget)
 *   live/state       LiveState                   status, pinned product, hearts (increment()), stream url
 *   chat/{id}        ChatMessage                 ordered by ts, last 30 streamed
 *   viewers/{anonId} { lastSeen }                presence heartbeat every 15 s, TTL 45 s
 *   events/{id}      TrackEvent                  written by the SDK via REST in batches
 */
import { getApps, initializeApp } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  initializeFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  addDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { firebaseConfig } from '../env';
import { catalogs, defaultLive } from '../catalog';
import type { ChatMessage, LiveState, StoreConfig, TrackEvent } from '../types';
import { PRESENCE_TTL_MS, type LiveBackend } from './live';

let db: Firestore | null = null;
function getDb(): Firestore {
  if (!db) {
    const app = getApps().find((a) => a.name === 'storyshop') ?? initializeApp(firebaseConfig, 'storyshop');
    db = initializeFirestore(app, { ignoreUndefinedProperties: true });
  }
  return db;
}

export function createFirebaseBackend(storeId: string): LiveBackend {
  const fs = getDb();
  const storeRef = doc(fs, 'stores', storeId);
  const stateRef = doc(fs, 'stores', storeId, 'live', 'state');
  const chatCol = collection(fs, 'stores', storeId, 'chat');
  const viewersCol = collection(fs, 'stores', storeId, 'viewers');
  const eventsCol = collection(fs, 'stores', storeId, 'events');
  const base = defaultLive(catalogs[storeId] ?? catalogs.lumen);
  const warn = (what: string) => (err: unknown) => console.warn(`[storyshop] ${what}`, err);

  return {
    kind: 'firestore',

    onState(cb) {
      return onSnapshot(
        stateRef,
        (s) => cb({ ...base, ...(s.data() as Partial<LiveState>) }),
        warn('live state'),
      );
    },

    onChat(cb) {
      return onSnapshot(
        query(chatCol, orderBy('ts', 'desc'), limit(30)),
        (s) => cb(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) })).reverse()),
        warn('chat'),
      );
    },

    onViewers(cb) {
      let seen: number[] = [];
      const emit = () => cb(seen.filter((t) => t > Date.now() - PRESENCE_TTL_MS).length);
      const unsub = onSnapshot(
        viewersCol,
        (s) => {
          seen = s.docs.map((d) => (d.data().lastSeen as number) ?? 0);
          emit();
        },
        warn('viewers'),
      );
      const t = setInterval(emit, 10_000);
      return () => {
        unsub();
        clearInterval(t);
      };
    },

    async sendChat(msg) {
      await addDoc(chatCol, { ...msg, text: msg.text.slice(0, 200), ts: Date.now() });
    },

    async sendHeart() {
      await setDoc(stateRef, { hearts: increment(1) }, { merge: true }); // atomic, no read-modify-write races
    },

    join(anonId) {
      const ref = doc(viewersCol, anonId);
      const beat = () => setDoc(ref, { lastSeen: Date.now() }).catch(warn('presence'));
      void beat();
      const t = setInterval(beat, 15_000);
      return () => {
        clearInterval(t);
        deleteDoc(ref).catch(() => {});
      };
    },

    async setState(patch) {
      await setDoc(stateRef, patch, { merge: true });
    },

    onEvents(cb) {
      return onSnapshot(
        query(eventsCol, orderBy('ts', 'desc'), limit(1000)),
        (s) => cb(s.docs.map((d) => d.data() as TrackEvent)),
        warn('events'),
      );
    },

    async getStore() {
      const s = await getDoc(storeRef);
      return s.exists() ? (s.data() as StoreConfig) : null;
    },

    async saveStore(store, live) {
      const batch = writeBatch(fs);
      batch.set(storeRef, store);
      batch.set(stateRef, live);
      await batch.commit();
    },

    async clear(what) {
      const col = what === 'chat' ? chatCol : what === 'events' ? eventsCol : viewersCol;
      for (;;) {
        const snap = await getDocs(query(col, limit(400)));
        if (snap.empty) break;
        const batch = writeBatch(fs);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    },
  };
}
