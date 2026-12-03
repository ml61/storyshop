/**
 * Live shopping: an in-page card + fullscreen live room.
 * Realtime (Firestore onSnapshot): live status, host-pinned product, chat, hearts, presence.
 * The Firestore SDK and hls.js are code-split and only download when this widget is on screen.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { getLiveBackend, type LiveBackend, type Unsub } from '../backend/live';
import type { ChatMessage, LiveState } from '../types';
import { productsById, useCtx } from './context';
import { CartButton, Sheets, Toast, useCommerce } from './Commerce';
import { IconClose, IconEye, IconHeart, IconBag, IconMuted, IconPin, IconSend, IconSound } from './icons';
import { hideOverlay, showOverlay } from './overlay';
import { useMoney } from './context';

const isHls = (url: string) => /\.m3u8(\?|$)/.test(url);

function useLiveState(backend: LiveBackend | null) {
  const [state, setState] = useState<LiveState | null>(null);
  const [viewers, setViewers] = useState(0);
  useEffect(() => {
    if (!backend) return;
    const subs: Unsub[] = [backend.onState(setState), backend.onViewers(setViewers)];
    return () => subs.forEach((u) => u());
  }, [backend]);
  return { state, viewers };
}

export function LiveWidget() {
  const ctx = useCtx();
  const { store, embed, analytics } = ctx;
  const money = useMoney();
  const [backend, setBackend] = useState<LiveBackend | null>(null);
  const { state, viewers } = useLiveState(backend);

  useEffect(() => {
    let alive = true;
    void getLiveBackend(store.id).then((b) => alive && setBackend(b));
    analytics.track('widget_impression', { embedId: embed.id });
    return () => {
      alive = false;
    };
  }, [store.id, analytics, embed.id]);

  if (!state || !backend) return <div className="ss-live"><div className="ss-live__card ss-live__card--loading" /></div>;

  const live = state.status === 'live';
  const featured = productsById(store, state.pinnedProductId ? [state.pinnedProductId] : store.stories[0]?.productIds ?? []);
  const open = () => {
    analytics.track('live_join', { embedId: embed.id, storyId: 'live' });
    showOverlay(ctx, <LiveRoom backend={backend} onClose={hideOverlay} />);
  };

  return (
    <section className="ss-live" aria-label={embed.title}>
      <div className="ss-live__card">
        <button type="button" className="ss-live__media" onClick={open} aria-label="Open live show">
          {!isHls(state.streamUrl) ? (
            <video src={state.streamUrl} poster={state.poster} muted autoPlay loop playsInline preload="metadata" />
          ) : (
            <img src={state.poster} alt="" />
          )}
          <span className={`ss-pill ss-pill--abs ${live ? 'ss-pill--live' : ''}`}>{live ? 'LIVE' : 'REPLAY'}</span>
        </button>
        <div className="ss-live__body">
          <p className="ss-eyebrow">
            {live ? (
              <>
                <span className="ss-dot" /> Live now · <IconEye /> {viewers + state.audienceBoost} watching
              </>
            ) : (
              <>{embed.title}</>
            )}
          </p>
          <h2 className="ss-live__title">{state.title}</h2>
          <p className="ss-live__host">Hosted by @{state.host} · shop every product without leaving the stream</p>
          <div className="ss-live__products">
            {featured.slice(0, 4).map((p) => (
              <figure key={p.id}>
                <img src={p.image} alt={p.title} loading="lazy" />
                <figcaption>{money(p.price)}</figcaption>
              </figure>
            ))}
          </div>
          <button type="button" className="ss-cta ss-cta--lg" onClick={open}>
            {live ? 'Join the live show' : 'Watch the replay'}
          </button>
          {!live && state.nextShowAt && (
            <p className="ss-live__next">
              Next show: {new Date(state.nextShowAt).toLocaleString(store.locale, { weekday: 'long', hour: '2-digit', minute: '2-digit' })}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

export function LiveRoom({ backend, onClose }: { backend: LiveBackend; onClose: () => void }) {
  const { store, analytics } = useCtx();
  const { state, viewers } = useLiveState(backend);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [hearts, setHearts] = useState<{ id: number; dx: number }[]>([]);
  const [text, setText] = useState('');
  const [muted, setMuted] = useState(false);
  const [name] = useState(() => `Guest ${Math.floor(100 + Math.random() * 900)}`);
  const video = useRef<HTMLVideoElement>(null);
  const lastHearts = useRef<number | null>(null);
  const myPending = useRef(0);
  const c = useCommerce('live');

  useEffect(() => {
    const unsub = backend.onChat(setChat);
    const leave = backend.join(analytics.anonId);
    return () => {
      unsub();
      leave();
    };
  }, [backend, analytics.anonId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && (c.sheet ? c.setSheet(null) : onClose());
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  const spawnHearts = (n: number) => {
    const fresh = Array.from({ length: Math.min(n, 8) }, () => ({ id: Math.random(), dx: Math.round(Math.random() * 60 - 30) }));
    setHearts((h) => [...h, ...fresh].slice(-24));
    setTimeout(() => setHearts((h) => h.filter((x) => !fresh.includes(x))), 1700);
  };

  // Hearts from everyone else arrive via the realtime counter.
  useEffect(() => {
    if (!state) return;
    if (lastHearts.current !== null && state.hearts > lastHearts.current) {
      const others = state.hearts - lastHearts.current - myPending.current;
      myPending.current = Math.max(0, myPending.current - (state.hearts - lastHearts.current));
      if (others > 0) spawnHearts(others);
    }
    lastHearts.current = state.hearts;
  }, [state?.hearts]);

  // Attach the stream: native for MP4 / Safari HLS; hls.js (lazy chunk) for HLS elsewhere.
  const streamUrl = state?.streamUrl;
  useEffect(() => {
    const v = video.current;
    if (!v || !streamUrl) return;
    let cancelled = false;
    let hls: { destroy(): void } | null = null;
    const play = () =>
      v.play().catch(() => {
        v.muted = true;
        setMuted(true);
        v.play().catch(() => {});
      });
    if (isHls(streamUrl) && !v.canPlayType('application/vnd.apple.mpegurl')) {
      void import('hls.js/light').then(({ default: Hls }) => {
        if (cancelled || !Hls.isSupported()) return;
        const h = new Hls({ lowLatencyMode: true });
        h.loadSource(streamUrl);
        h.attachMedia(v);
        hls = h;
        play();
      });
    } else {
      v.src = streamUrl;
      play();
    }
    return () => {
      cancelled = true;
      hls?.destroy();
    };
  }, [streamUrl]);

  if (!state) return null;
  const live = state.status === 'live';
  const pinned = state.pinnedProductId ? store.products.find((p) => p.id === state.pinnedProductId) : undefined;

  const sendHeart = () => {
    myPending.current += 1;
    spawnHearts(1);
    void backend.sendHeart();
    analytics.track('heart', { storyId: 'live' });
  };

  const send = (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    void backend.sendChat({ name, text: t, role: 'viewer' });
    analytics.track('chat_message', { storyId: 'live' });
    setText('');
  };

  return (
    <div className="ss-overlay" role="dialog" aria-modal="true" aria-label={state.title}>
      <div className="ss-overlay__bg" style={{ backgroundImage: state.poster ? `url(${state.poster})` : undefined }} onClick={onClose} />
      <div className="ss-stage">
        <video ref={video} className="ss-stage__video" poster={state.poster} playsInline loop={!isHls(state.streamUrl)} />

        <header className="ss-stage__head ss-stage__head--live">
          <span className={`ss-pill ${live ? 'ss-pill--live' : ''}`}>{live ? 'LIVE' : 'REPLAY'}</span>
          <span className="ss-pill">
            <IconEye /> {viewers + state.audienceBoost}
          </span>
          <span className="ss-stage__who">
            <b>{state.title}</b>
            <small>@{state.host}</small>
          </span>
          <button
            type="button"
            className="ss-icon"
            aria-label={muted ? 'Unmute' : 'Mute'}
            onClick={() => {
              video.current!.muted = !muted;
              setMuted(!muted);
            }}
          >
            {muted ? <IconMuted /> : <IconSound />}
          </button>
          <CartButton c={c} />
          <button type="button" className="ss-icon" aria-label="Close" onClick={onClose}>
            <IconClose />
          </button>
        </header>

        <div className="ss-hearts" aria-hidden="true">
          {hearts.map((h) => (
            <span key={h.id} className="ss-heart-float" style={{ ['--dx' as string]: `${h.dx}px` }}>
              <IconHeart filled />
            </span>
          ))}
        </div>

        <div className="ss-rail">
          <button type="button" className="ss-rail__btn" aria-label="Products in this show" onClick={() => c.setSheet({ kind: 'list', products: store.products.slice(0, 8) })}>
            <IconBag />
          </button>
          <button type="button" className="ss-rail__btn ss-rail__btn--heart" aria-label="Send a heart" onClick={sendHeart}>
            <IconHeart filled />
          </button>
          <small>{state.hearts}</small>
        </div>

        <div className="ss-live-bottom">
          <div className="ss-chat" aria-live="polite">
            {chat.slice(-8).map((m) => (
              <p key={m.id} className={m.role === 'host' ? 'is-host' : undefined}>
                <b>{m.role === 'host' ? `@${state.host} · host` : m.name}</b>
                {m.text}
              </p>
            ))}
          </div>
          {pinned && (
            <div className="ss-pinned" key={pinned.id}>
              <span className="ss-pinned__tag">
                <IconPin /> Pinned by host
              </span>
              <img src={pinned.image} alt="" />
              <span className="ss-chip__text">
                <b>{pinned.title}</b>
                <PinnedPrice price={pinned.price} compareAt={pinned.compareAt} />
              </span>
              <button type="button" className="ss-cta ss-cta--sm" onClick={() => c.quickAdd(pinned)}>
                Add
              </button>
            </div>
          )}
          {live && (
            <form className="ss-chat__form" onSubmit={send}>
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.stopPropagation() /* don't trigger host-page shortcuts */}
                placeholder="Ask about sizes, fit…"
                maxLength={200}
                aria-label="Chat message"
              />
              <button type="submit" className="ss-icon" aria-label="Send">
                <IconSend />
              </button>
            </form>
          )}
        </div>

        <Toast c={c} />
        <Sheets c={c} storyTitle={state.title} />
      </div>
    </div>
  );
}

function PinnedPrice({ price, compareAt }: { price: number; compareAt?: number }) {
  const money = useMoney();
  return (
    <span>
      {money(price)} {compareAt && <s>{money(compareAt)}</s>}
    </span>
  );
}
