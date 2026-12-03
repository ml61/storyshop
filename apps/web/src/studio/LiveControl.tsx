import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { LiveBackend } from '@storyshop/sdk/live';
import { HLS_TEST_STREAM } from '@storyshop/sdk/catalog';
import type { ChatMessage, LiveState, StoreConfig } from '@storyshop/sdk/types';

const NAMES = ['Ana', 'Lucía', 'Sofía', 'Camila', 'Valentina', 'Martina', 'Noa', 'Julia', 'Mia', 'Elena', 'Bruna', 'Inés'];
const LINES = [
  'Love this look 😍', 'Does it come in M?', 'How tall is she?', 'Need those heels!!', 'Is shipping free to Lisbon?',
  'Just ordered 🛍️', 'Can you show the back?', 'The sequins 🔥', 'Hola desde Buenos Aires 👋', 'Is it true to size?',
  'Obsessed with the bag', 'Will there be a discount code?',
];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export function LiveControl({ store, backend }: { store: StoreConfig; backend: LiveBackend }) {
  const [state, setState] = useState<LiveState | null>(null);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [viewers, setViewers] = useState(0);
  const [msg, setMsg] = useState('');
  const [title, setTitle] = useState('');
  const [sim, setSim] = useState(false);
  const chatList = useRef<HTMLDivElement>(null);
  const money = new Intl.NumberFormat(store.locale, { style: 'currency', currency: store.currency });

  useEffect(() => {
    const subs = [
      backend.onState((s) => {
        setState(s);
        setTitle((t) => t || s.title);
      }),
      backend.onChat(setChat),
      backend.onViewers(setViewers),
    ];
    return () => subs.forEach((u) => u());
  }, [backend]);

  useEffect(() => {
    const el = chatList.current;
    if (el) el.scrollTop = el.scrollHeight; // scroll the list only, never the page
  }, [chat.length]);

  // Simulated audience (clearly labelled): scripted chat + hearts so a 1-person demo feels alive.
  useEffect(() => {
    if (!sim) return;
    void backend.setState({ audienceBoost: 140 + Math.floor(Math.random() * 60) });
    const chatT = setInterval(() => void backend.sendChat({ name: pick(NAMES), text: pick(LINES), role: 'viewer' }), 3500);
    const heartT = setInterval(() => {
      for (let i = 0; i < 1 + Math.floor(Math.random() * 3); i++) void backend.sendHeart();
    }, 1600);
    return () => {
      clearInterval(chatT);
      clearInterval(heartT);
      void backend.setState({ audienceBoost: 0 });
    };
  }, [sim, backend]);

  if (!state) return <p className="st-muted">Loading live state…</p>;
  const live = state.status === 'live';
  const pinned = store.products.find((p) => p.id === state.pinnedProductId);
  const streams = [...store.stories.map((s) => ({ url: s.video, label: `Clip · ${s.title}`, poster: s.poster })), { url: HLS_TEST_STREAM, label: 'HLS test stream (hls.js)', poster: undefined }];

  const toggleLive = () =>
    backend.setState(live ? { status: 'offline', pinnedProductId: null, startedAt: null } : { status: 'live', startedAt: Date.now(), title });

  const send = (e: FormEvent) => {
    e.preventDefault();
    if (!msg.trim()) return;
    void backend.sendChat({ name: 'host', text: msg.trim(), role: 'host' });
    setMsg('');
  };

  return (
    <div className="st-live">
      <section className="st-card st-preview">
        <div className="st-phone">
          {state.streamUrl.endsWith('.m3u8') ? (
            <div className="st-phone__hls">HLS stream · plays in the shopper's player via hls.js</div>
          ) : (
            <video key={state.streamUrl} src={state.streamUrl} poster={state.poster} muted autoPlay loop playsInline />
          )}
          <span className={`st-pill ${live ? 'is-live' : ''}`}>{live ? 'LIVE' : 'OFFLINE'}</span>
          {pinned && (
            <div className="st-phone__pin" key={pinned.id}>
              <img src={pinned.image} alt="" />
              <span>
                <small>📌 Pinned</small>
                <b>{pinned.title}</b>
              </span>
            </div>
          )}
        </div>
        <p className="st-muted st-center">What shoppers see right now</p>
      </section>

      <section className="st-card">
        <h3>Show controls</h3>
        <label className="st-field">
          <span>Title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => title !== state.title && backend.setState({ title })} />
        </label>
        <label className="st-field">
          <span>Stream source</span>
          <select
            value={state.streamUrl}
            onChange={(e) => {
              const s = streams.find((x) => x.url === e.target.value)!;
              void backend.setState({ streamUrl: s.url, poster: s.poster ?? store.stories[0]?.poster });
            }}
          >
            {streams.map((s) => (
              <option key={s.url} value={s.url}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <button className={`st-btn st-btn--lg ${live ? 'st-btn--danger' : 'st-btn--live'}`} onClick={() => void toggleLive()}>
          {live ? '■ End show' : '● Go live'}
        </button>
        <div className="st-stats">
          <div>
            <b>{viewers}</b>
            <small>real viewers</small>
          </div>
          <div>
            <b>{state.hearts}</b>
            <small>hearts</small>
          </div>
          <div>
            <b>{chat.length}</b>
            <small>messages</small>
          </div>
        </div>
        <label className="st-toggle">
          <input type="checkbox" checked={sim} onChange={(e) => setSim(e.target.checked)} />
          <span>
            Simulated audience <small>+{state.audienceBoost} viewers, scripted chat &amp; hearts (demo only)</small>
          </span>
        </label>
      </section>

      <section className="st-card st-pinboard">
        <h3>Pin a product</h3>
        <p className="st-muted">The pinned product slides into every shopper's player instantly (Firestore onSnapshot).</p>
        <div className="st-products">
          {store.products.map((p) => {
            const on = p.id === state.pinnedProductId;
            return (
              <button key={p.id} className={on ? 'is-pinned' : ''} onClick={() => void backend.setState({ pinnedProductId: on ? null : p.id })}>
                <img src={p.image} alt="" />
                <span>{p.title}</span>
                <b>{money.format(p.price)}</b>
                <em>{on ? 'Unpin' : 'Pin'}</em>
              </button>
            );
          })}
        </div>
      </section>

      <section className="st-card st-chat">
        <div className="st-chat__head">
          <h3>Live chat</h3>
          <button className="st-link" onClick={() => void backend.clear('chat')}>
            Clear
          </button>
        </div>
        <div className="st-chat__list" ref={chatList}>
          {chat.length === 0 && <p className="st-muted">No messages yet.</p>}
          {chat.map((m) => (
            <p key={m.id} className={m.role === 'host' ? 'is-host' : ''}>
              <b>{m.role === 'host' ? 'You (host)' : m.name}</b> {m.text}
            </p>
          ))}
        </div>
        <form onSubmit={send} className="st-chat__form">
          <input value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Reply as host…" maxLength={200} />
          <button className="st-btn">Send</button>
        </form>
      </section>
    </div>
  );
}
