import { useEffect, useMemo, useRef, useState } from 'react';
import type { Story } from '../types';
import { productsById, useCtx, useMoney } from './context';
import { IconChevron, IconPlay } from './icons';
import { hideOverlay, showOverlay } from './overlay';
import { StoryViewer } from './Viewer';

const saveData = () => Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

export function StoriesWidget() {
  const ctx = useCtx();
  const { store, embed, analytics } = ctx;
  const row = useRef<HTMLDivElement>(null);

  const stories = useMemo(() => {
    const ids = embed.storyIds ?? store.stories.map((s) => s.id);
    return ids.map((id) => store.stories.find((s) => s.id === id)).filter((s): s is Story => Boolean(s));
  }, [store, embed]);

  useEffect(() => {
    analytics.track('widget_impression', { embedId: embed.id });
  }, [analytics, embed.id]);

  const open = (i: number) => {
    analytics.track('story_open', { embedId: embed.id, storyId: stories[i].id, storyTitle: stories[i].title });
    showOverlay(ctx, <StoryViewer stories={stories} start={i} onClose={hideOverlay} />);
  };

  const scroll = (dir: 1 | -1) => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.8, behavior: 'smooth' });

  return (
    <section className="ss-stories" aria-label={embed.title}>
      <header className="ss-stories__head">
        <div>
          <h2 className="ss-stories__title">{embed.title}</h2>
          {embed.subtitle && <p className="ss-stories__sub">{embed.subtitle}</p>}
        </div>
        <div className="ss-arrows">
          <button type="button" className="ss-round" aria-label="Scroll left" onClick={() => scroll(-1)}>
            <IconChevron dir="left" />
          </button>
          <button type="button" className="ss-round" aria-label="Scroll right" onClick={() => scroll(1)}>
            <IconChevron dir="right" />
          </button>
        </div>
      </header>
      <div className="ss-row" ref={row}>
        {stories.map((s, i) => (
          <StoryCard key={s.id} story={s} onOpen={() => open(i)} />
        ))}
      </div>
      <p className="ss-powered">
        Shoppable video by <b>Storyshop</b>
      </p>
    </section>
  );
}

function StoryCard({ story, onOpen }: { story: Story; onOpen: () => void }) {
  const { store } = useCtx();
  const money = useMoney();
  const video = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);
  const products = productsById(store, story.productIds);

  // Muted preview plays only while the card is on screen; the file isn't requested until then.
  useEffect(() => {
    const v = video.current;
    if (!v || saveData()) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.6 });
    io.observe(v);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (visible) {
      if (!v.getAttribute('src')) v.src = story.video;
      v.play().catch(() => {});
    } else v.pause();
  }, [visible, story.video]);

  return (
    <button type="button" className="ss-card" onClick={onOpen} aria-label={`Watch: ${story.title}`}>
      <video ref={video} muted playsInline loop preload="none" poster={story.poster} />
      <span className="ss-card__shade" />
      <span className="ss-card__play">
        <IconPlay />
      </span>
      <span className="ss-card__meta">
        <b>@{story.creator}</b>
        <span>{story.title}</span>
      </span>
      {products.length > 0 && (
        <span className="ss-card__shop">
          <img src={products[0].image} alt="" loading="lazy" />
          <span>
            Shop {products.length} · from {money(Math.min(...products.map((p) => p.price)))}
          </span>
        </span>
      )}
    </button>
  );
}
