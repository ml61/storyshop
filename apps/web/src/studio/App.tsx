/**
 * Storyshop Studio — the vendor-side dashboard a brand's team (or a CSM) uses:
 * run a live show, watch attribution numbers update in real time, grab embed codes.
 */
import { useEffect, useState } from 'react';
import { catalogs, defaultLive } from '@storyshop/sdk/catalog';
import { getLiveBackend, type LiveBackend } from '@storyshop/sdk/live';
import { firebaseConfig } from '@storyshop/sdk/env';
import { LiveControl } from './LiveControl';
import { Analytics } from './Analytics';
import { Embed } from './Embed';

type Tab = 'live' | 'analytics' | 'embed';
const TABS: { id: Tab; label: string; hint: string }[] = [
  { id: 'live', label: 'Live room', hint: 'Run a show, pin products' },
  { id: 'analytics', label: 'Analytics', hint: 'Funnel & attribution' },
  { id: 'embed', label: 'Install', hint: 'Embed codes per platform' },
];

export function App() {
  const params = new URLSearchParams(location.search);
  const [storeId, setStoreId] = useState(params.get('store') ?? 'lumen');
  const [tab, setTab] = useState<Tab>((params.get('tab') as Tab) ?? 'live');
  const [backend, setBackend] = useState<LiveBackend | null>(null);
  const [busy, setBusy] = useState(false);
  const store = catalogs[storeId];

  useEffect(() => {
    setBackend(null);
    void getLiveBackend(storeId).then(setBackend);
  }, [storeId]);

  useEffect(() => {
    const u = new URL(location.href);
    u.searchParams.set('store', storeId);
    u.searchParams.set('tab', tab);
    history.replaceState(null, '', u);
  }, [storeId, tab]);

  const reset = async () => {
    if (!backend || !confirm(`Reset ${store.name}: re-seed config, end the live show, clear chat + events?`)) return;
    setBusy(true);
    await backend.saveStore(store, defaultLive(store));
    await Promise.all([backend.clear('chat'), backend.clear('events'), backend.clear('viewers')]);
    setBusy(false);
  };

  return (
    <div className="st">
      <aside className="st-side">
        <div className="st-brand">
          <span className="st-brand__mark">▶</span>
          <span>
            Storyshop <small>Studio</small>
          </span>
        </div>

        <label className="st-field">
          <span>Store</span>
          <select value={storeId} onChange={(e) => setStoreId(e.target.value)}>
            {Object.values(catalogs).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {s.platform.toUpperCase()}
              </option>
            ))}
          </select>
        </label>

        <nav className="st-nav">
          {TABS.map((t) => (
            <button key={t.id} className={tab === t.id ? 'is-active' : ''} onClick={() => setTab(t.id)}>
              <b>{t.label}</b>
              <small>{t.hint}</small>
            </button>
          ))}
        </nav>

        <div className="st-side__foot">
          <p className={`st-conn ${backend?.kind === 'firestore' ? 'is-ok' : ''}`}>
            <span /> {backend?.kind === 'firestore' ? `Firestore · ${firebaseConfig.projectId}` : backend ? 'Local mode (no Firebase)' : 'Connecting…'}
          </p>
          <a className="st-btn st-btn--ghost" href={storeId === 'parfois' ? 'https://www.parfois.com/es/es/home/' : '/'} target="_blank" rel="noreferrer">
            Open {store.name} ↗
          </a>
          <button className="st-btn st-btn--ghost" disabled={busy || !backend} onClick={reset}>
            {busy ? 'Resetting…' : 'Reset demo data'}
          </button>
        </div>
      </aside>

      <main className="st-main">
        <header className="st-head">
          <div>
            <p className="st-eyebrow">{store.name}</p>
            <h1>{TABS.find((t) => t.id === tab)!.label}</h1>
          </div>
        </header>
        {!backend ? (
          <p className="st-muted">Connecting to backend…</p>
        ) : tab === 'live' ? (
          <LiveControl key={storeId} store={store} backend={backend} />
        ) : tab === 'analytics' ? (
          <Analytics key={storeId} store={store} backend={backend} />
        ) : (
          <Embed store={store} />
        )}
      </main>
    </div>
  );
}
