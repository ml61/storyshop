import { Component, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import css from './widget.css?inline';
import { Ctx, type WidgetContext } from './context';

let sheet: CSSStyleSheet | null = null;

/** One parsed stylesheet shared by every shadow root (cheaper than a <style> per widget). */
export function adoptStyles(shadow: ShadowRoot) {
  try {
    if (!sheet) {
      sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
    }
    shadow.adoptedStyleSheets = [sheet];
  } catch {
    const style = document.createElement('style');
    style.textContent = css;
    shadow.appendChild(style);
  }
}

class ErrorBoundary extends Component<{ ctx: WidgetContext; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.warn('[storyshop] widget crashed (host page unaffected)', err);
    this.props.ctx.analytics.track('sdk_error', { embedId: this.props.ctx.embed.id, meta: String(err).slice(0, 200) });
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function Provider({ ctx, children }: { ctx: WidgetContext; children: ReactNode }) {
  return (
    <ErrorBoundary ctx={ctx}>
      <Ctx.Provider value={ctx}>{children}</Ctx.Provider>
    </ErrorBoundary>
  );
}

let overlay: { root: Root; container: HTMLElement } | null = null;
let restoreOverflow = '';

function getOverlay() {
  if (overlay) return overlay;
  const host = document.createElement('div');
  host.id = 'storyshop-overlay';
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483000;pointer-events:none';
  document.body.appendChild(host);
  const shadow = host.attachShadow({ mode: 'open' });
  adoptStyles(shadow);
  const container = document.createElement('div');
  container.className = 'ss-root';
  shadow.appendChild(container);
  overlay = { root: createRoot(container), container };
  return overlay;
}

/** Fullscreen viewers live in their own shadow host on <body>, so host `transform`/`overflow` can't clip them. */
export function showOverlay(ctx: WidgetContext, node: ReactNode) {
  const o = getOverlay();
  o.container.style.setProperty('--ss-accent', ctx.store.accent);
  restoreOverflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = 'hidden'; // scroll lock
  o.root.render(<Provider ctx={ctx}>{node}</Provider>);
}

export function hideOverlay() {
  overlay?.root.render(null);
  document.documentElement.style.overflow = restoreOverflow;
}
