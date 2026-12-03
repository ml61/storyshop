import { useEffect, useMemo, useState } from 'react';
import type { LiveBackend } from '@storyshop/sdk/live';
import type { StoreConfig, TrackEvent } from '@storyshop/sdk/types';

const count = (evs: TrackEvent[], name: string) => evs.filter((e) => e.name === name).length;

function compute(events: TrackEvent[], store: StoreConfig) {
  const purchases = events.filter((e) => e.name === 'purchase');
  const revenue = purchases.reduce((n, e) => n + (e.value ?? 0), 0);
  const funnel = [
    { label: 'Widget impressions', n: count(events, 'widget_impression') },
    { label: 'Video opens', n: count(events, 'story_open') + count(events, 'live_join') },
    { label: 'Product clicks', n: count(events, 'product_click') },
    { label: 'Add to cart', n: count(events, 'add_to_cart') },
    { label: 'Purchases', n: purchases.length },
  ];
  const rows = [...store.stories.map((s) => ({ id: s.id, title: s.title, creator: s.creator })), { id: 'live', title: 'Live show', creator: 'host' }]
    .map((s) => {
      const of = (name: string, key: 'storyId' | 'attributedStoryId' = 'storyId') => events.filter((e) => e.name === name && e[key] === s.id);
      const rev = of('purchase', 'attributedStoryId').reduce((n, e) => n + (e.value ?? 0), 0);
      const views = of('story_view').length + of('live_join').length;
      return { ...s, views, clicks: of('product_click').length, atc: of('add_to_cart', 'attributedStoryId').length, orders: of('purchase', 'attributedStoryId').length, rev };
    })
    .filter((r) => r.views || r.atc || r.rev)
    .sort((a, b) => b.rev - a.rev || b.atc - a.atc || b.views - a.views);
  return {
    funnel,
    rows,
    revenue,
    orders: purchases.length,
    aov: purchases.length ? revenue / purchases.length : 0,
    sessions: new Set(events.map((e) => e.sessionId)).size,
    errors: count(events, 'sdk_error'),
  };
}

const ago = (ts: number) => {
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
  return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)}m ago` : `${Math.round(s / 3600)}h ago`;
};

export function Analytics({ store, backend }: { store: StoreConfig; backend: LiveBackend }) {
  const [events, setEvents] = useState<TrackEvent[]>([]);
  const [, tick] = useState(0);
  const money = new Intl.NumberFormat(store.locale, { style: 'currency', currency: store.currency });
  useEffect(() => backend.onEvents(setEvents), [backend]);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 5000);
    return () => clearInterval(t);
  }, []);
  const m = useMemo(() => compute(events, store), [events, store]);
  const top = Math.max(1, m.funnel[0].n, ...m.funnel.map((f) => f.n));

  return (
    <div className="st-analytics">
      <div className="st-kpis">
        <Kpi label="Video-attributed revenue" value={money.format(m.revenue)} accent />
        <Kpi label="Orders from video" value={String(m.orders)} />
        <Kpi label="Avg. order value" value={money.format(m.aov)} />
        <Kpi label="Sessions reached" value={String(m.sessions)} />
        <Kpi label="SDK errors" value={String(m.errors)} />
      </div>

      <div className="st-two">
        <section className="st-card">
          <h3>Shoppable video funnel</h3>
          <p className="st-muted">Every step is an SDK event, also pushed to the merchant's GA4 dataLayer.</p>
          <ol className="st-funnel">
            {m.funnel.map((f, i) => {
              const prev = i ? m.funnel[i - 1].n : 0;
              const rate = i && prev ? Math.round((f.n / prev) * 100) : null;
              return (
                <li key={f.label} title={`${f.label}: ${f.n}${rate != null ? ` (${rate}% of previous step)` : ''}`}>
                  <span className="st-funnel__label">{f.label}</span>
                  <span className="st-funnel__track">
                    <span className="st-funnel__bar" style={{ width: `${(f.n / top) * 100}%` }} />
                  </span>
                  <b>{f.n}</b>
                  <small>{rate != null ? `${rate}%` : ''}</small>
                </li>
              );
            })}
          </ol>
        </section>

        <section className="st-card">
          <h3>Revenue by video</h3>
          <p className="st-muted">Last-touch attribution: the last video the shopper engaged with before buying.</p>
          <table className="st-table">
            <thead>
              <tr>
                <th>Video</th>
                <th>Views</th>
                <th>Clicks</th>
                <th>Add to cart</th>
                <th>Revenue</th>
              </tr>
            </thead>
            <tbody>
              {m.rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="st-muted">
                    No video activity yet. Open the store and watch a story.
                  </td>
                </tr>
              )}
              {m.rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <b>{r.title}</b>
                    <small>@{r.creator}</small>
                  </td>
                  <td>{r.views}</td>
                  <td>{r.clicks}</td>
                  <td>{r.atc}</td>
                  <td>
                    <b>{money.format(r.rev)}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      <section className="st-card">
        <div className="st-chat__head">
          <h3>Live event stream</h3>
          <button className="st-link" onClick={() => void backend.clear('events')}>
            Clear events
          </button>
        </div>
        <ul className="st-events">
          {events.slice(0, 30).map((e) => (
            <li key={e.id ?? `${e.ts}${e.name}`}>
              <code className={`st-ev st-ev--${e.name}`}>{e.name}</code>
              <span>
                {[e.storyId && `story ${e.storyId}`, e.productId && `product ${e.productId}`, e.value != null && money.format(e.value), e.attributedStoryId && e.name !== 'add_to_cart' && `→ ${e.attributedStoryId}`]
                  .filter(Boolean)
                  .join(' · ') || e.embedId || e.page}
              </span>
              <small>
                {(e.sessionId ?? "").slice(0, 6)} · {ago(e.ts)}
              </small>
            </li>
          ))}
          {events.length === 0 && <li className="st-muted">Waiting for events… open the demo store in another tab.</li>}
        </ul>
      </section>
    </div>
  );
}

function Kpi({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`st-kpi ${accent ? 'is-accent' : ''}`}>
      <small>{label}</small>
      <b>{value}</b>
    </div>
  );
}
