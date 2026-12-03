/** Fullscreen vertical story player (TikTok/Reels-style) with in-video shopping. */
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { Story } from '../types';
import { productsById, useCtx } from './context';
import { CartButton, ProductChip, Sheets, Toast, useCommerce } from './Commerce';
import { IconChevron, IconClose, IconMuted, IconPlay, IconSound } from './icons';

export function StoryViewer({ stories, start, onClose }: { stories: Story[]; start: number; onClose: () => void }) {
  const { store, analytics, embed } = useCtx();
  const [i, setI] = useState(start);
  const story = stories[i];
  const c = useCommerce(story.id);
  const video = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const down = useRef<{ x: number; y: number } | null>(null);
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const products = productsById(store, story.productIds);

  const go = (d: number) => setI((x) => (x + d + stories.length) % stories.length);

  // New story: play with sound if the browser allows (user just clicked), else fall back to muted.
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.muted = muted;
    setPaused(false);
    v.play().catch(() => {
      v.muted = true;
      setMuted(true);
      v.play().catch(() => {});
    });
    analytics.track('story_view', { storyId: story.id, embedId: embed.id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story.id]);

  // Progress bar driven by rAF + transform (no React re-render per frame).
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const v = video.current;
      if (v && bar.current && v.duration) bar.current.style.transform = `scaleX(${v.currentTime / v.duration})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') (c.sheet ? c.setSheet(null) : onClose());
      else if (!c.sheet && e.key === 'ArrowRight') go(1);
      else if (!c.sheet && e.key === 'ArrowLeft') go(-1);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  const togglePause = () => {
    const v = video.current!;
    if (v.paused) void v.play();
    else v.pause();
    setPaused(v.paused);
  };

  const onEnded = () => {
    analytics.track('video_complete', { storyId: story.id, embedId: embed.id, storyTitle: story.title });
    if (c.sheet) void video.current?.play(); // shopper is busy shopping: keep looping, don't skip
    else go(1);
  };

  // Tap left/right = prev/next, tap centre = pause, vertical swipe = next/prev.
  const onPointerDown = (e: PointerEvent) => (down.current = { x: e.clientX, y: e.clientY });
  const onPointerUp = (e: PointerEvent) => {
    const d = down.current;
    down.current = null;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dy) > 50 && Math.abs(dy) > Math.abs(dx)) return go(dy < 0 ? 1 : -1);
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const rel = (e.clientX - r.left) / r.width;
    if (rel < 0.3) go(-1);
    else if (rel > 0.7) go(1);
    else togglePause();
  };

  return (
    <div className="ss-overlay" role="dialog" aria-modal="true" aria-label={story.title}>
      <div className="ss-overlay__bg" style={{ backgroundImage: story.poster ? `url(${story.poster})` : undefined }} onClick={onClose} />
      <button type="button" className="ss-nav" aria-label="Previous video" onClick={() => go(-1)}>
        <IconChevron dir="left" />
      </button>

      <div className="ss-stage">
        <video
          ref={video}
          className="ss-stage__video"
          src={story.video}
          poster={story.poster}
          playsInline
          autoPlay
          onEnded={onEnded}
        />

        <div className="ss-progress">
          {stories.map((s, j) => (
            <span key={s.id} className="ss-progress__track">
              <span
                className="ss-progress__fill"
                ref={j === i ? bar : undefined}
                style={{ transform: `scaleX(${j < i ? 1 : 0})` }}
              />
            </span>
          ))}
        </div>

        <header className="ss-stage__head">
          <span className="ss-avatar">{story.creator[0]?.toUpperCase()}</span>
          <span className="ss-stage__who">
            <b>@{story.creator}</b>
            <small>{story.title}</small>
          </span>
          <button
            type="button"
            className="ss-icon"
            aria-label={muted ? 'Unmute' : 'Mute'}
            onClick={() => {
              const v = video.current!;
              v.muted = !muted;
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

        <div className="ss-gesture" onPointerDown={onPointerDown} onPointerUp={onPointerUp} />
        {paused && (
          <div className="ss-paused" aria-hidden="true">
            <IconPlay />
          </div>
        )}

        <div className="ss-tray">
          {products.map((p) => (
            <ProductChip key={p.id} product={p} c={c} />
          ))}
        </div>

        <Toast c={c} />
        <Sheets c={c} storyTitle={story.title} />
      </div>

      <button type="button" className="ss-nav" aria-label="Next video" onClick={() => go(1)}>
        <IconChevron dir="right" />
      </button>
    </div>
  );
}
