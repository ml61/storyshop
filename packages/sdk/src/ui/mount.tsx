/**
 * Widget chunk entry (lazy-loaded by the loader when a placeholder nears the viewport).
 * Renders React into a Shadow DOM: the merchant's CSS can't break the widget and the
 * widget's CSS can't leak into the merchant's page.
 */
import { createRoot } from 'react-dom/client';
import type { WidgetContext } from './context';
import { adoptStyles, hideOverlay, Provider, showOverlay } from './overlay';
import { StoriesWidget } from './Stories';
import { LiveWidget } from './Live';
import { StoryViewer } from './Viewer';

export function mount(el: HTMLElement, ctx: WidgetContext) {
  const shadow = el.shadowRoot ?? el.attachShadow({ mode: 'open' });
  adoptStyles(shadow);
  const container = document.createElement('div');
  container.className = 'ss-root';
  container.style.setProperty('--ss-accent', ctx.store.accent);
  shadow.appendChild(container);
  createRoot(container).render(
    <Provider ctx={ctx}>{ctx.embed.type === 'live' ? <LiveWidget /> : <StoriesWidget />}</Provider>,
  );
  // Widget is in place: release the reserved height so it sizes naturally.
  setTimeout(() => (el.style.minHeight = ''), 50);
}

/** Programmatic API: Storyshop.open(storyId), e.g. a "Watch the look" button on a product page. */
export function openStory(ctx: WidgetContext, storyId?: string) {
  const stories = ctx.store.stories;
  const start = Math.max(0, stories.findIndex((s) => s.id === storyId));
  ctx.analytics.track('story_open', { storyId: stories[start]?.id, storyTitle: stories[start]?.title });
  showOverlay(ctx, <StoryViewer stories={stories} start={start} onClose={hideOverlay} />);
}
