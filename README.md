# Storyshop

A small shoppable-video and live-shopping SDK. A store adds one script tag, and gets video stories and a live shopping room where shoppers add products to the store's **real** cart without leaving the video.

Built with React, TypeScript, Vite, Firebase (Firestore and Hosting) and Node.js.

**Live demo**

- Demo store: https://storyshop-demo.web.app
- Studio (the brand's back office: live control, analytics, embed codes): https://storyshop-demo.web.app/studio/
- The SDK file: https://storyshop-demo.web.app/sdk/storyshop.js

Open the store and Studio side by side: pin a product or start the live show in Studio, and the store updates within a second.

## Add it to any page

```html
<!-- in <head> -->
<script type="module" src="https://storyshop-demo.web.app/sdk/storyshop.js" data-store="lumen" async></script>

<!-- where the widgets should appear -->
<div data-storyshop="party-stories"></div>
<div data-storyshop="live"></div>
```

To try it on a site you don't control, paste this into the DevTools console. `data-debug` opens the Storyshop inspector:

```js
(() => {
  const s = document.createElement('script');
  s.type = 'module';
  s.src = 'https://storyshop-demo.web.app/sdk/storyshop.js';
  s.dataset.store = 'lumen'; // or 'parfois' on parfois.com
  s.dataset.debug = '';
  document.head.append(s);
})();
```

With `data-store="parfois"` on parfois.com (a Salesforce Commerce Cloud store), the widgets are placed into the page by remote config, and **Add to cart puts the item in the store's real basket** through SFCC's `Cart-AddProduct`.

## Features

- **Stories:** a vertical video carousel, a full-screen viewer, and product cards with size picker and add to cart.
- **Live shopping:** an HLS player, live chat, hearts, a viewer count and a pinned product, all controlled from Studio in real time.
- **Real carts:** one cart interface with adapters for Shopify (Ajax Cart API) and SFCC/SFRA (`Cart-AddProduct`). A store can plug in its own with `Storyshop.setCartAdapter()`.
- **Analytics:** GA4 ecommerce events pushed into the store's `dataLayer` (so GTM sees them), plus batched events into Firestore for Studio's live dashboard. Sales are attributed to the last video watched.
- **Remote placement:** the vendor's config can decide where widgets go (CSS selectors), with no code change on the store.

## How it works

```mermaid
flowchart TB
  subgraph Store["Store page (any site)"]
    L["storyshop.js loader · 4.5 KB gzipped"]
    W["Widgets chunk · React in Shadow DOM"]
    L -- "placeholder near the screen → import()" --> W
  end
  subgraph Firebase["Firebase (Google Cloud project)"]
    H["Hosting + CDN · SDK, store, Studio"]
    F[("Firestore · store config, live state, chat, events")]
  end
  S["Studio (React app)"]
  H --> L
  W -- "config, chat, hearts, events" --> F
  F -- "realtime updates (onSnapshot)" --> W
  S -- "live control" --> F
  F -- "live dashboard (onSnapshot)" --> S
```

The SDK is built to be a good guest on someone else's page:

- **Tiny loader, everything else lazy.** The loader has no React and no Firebase. When a placeholder scrolls near the screen (IntersectionObserver), it loads the widget chunk. Firestore loads only for live features, and hls.js only for HLS streams in browsers that can't play them natively.
- **No layout shift.** Placeholders get their height reserved before anything loads.
- **Style isolation.** Widgets render inside Shadow DOM, so the store's CSS and the widget's CSS can't affect each other.
- **Never break the host.** Boot is wrapped in try/catch, widgets sit in error boundaries, and a failed widget collapses its placeholder instead of throwing. If Firestore is unreachable, the SDK falls back to a bundled catalog.
- **One global, plus events.** `window.Storyshop` (`open`, `track`, `on`, `setCartAdapter`, `refresh`) and DOM events like `storyshop:add_to_cart` and `storyshop:purchase`.
- **Single-page apps.** A MutationObserver picks up placeholders rendered later.
- **Caching.** `storyshop.js` keeps a stable URL with a 5-minute cache; hashed chunks are cached for a year (`immutable`).

| Production file | Gzipped | Loads |
| --- | --- | --- |
| `storyshop.js` (loader) | 4.5 KB | On every page |
| `mount-*.js` (React and widgets) | 79 KB | When a placeholder is near the screen |
| `live-firebase-*.js` (Firestore) | 147 KB | Live and realtime features only |
| `hls.light-*.js` | 114 KB | HLS streams, not in Safari |
| `inspector-*.js` | 2 KB | With `?storyshop_debug` or `data-debug` |

## Project structure

```
packages/sdk/          the embeddable SDK
  src/loader.ts          entry: settings, lazy mounting, remote placements, window.Storyshop
  src/cart.ts            cart bridge + Shopify and SFCC adapters
  src/analytics.ts       dataLayer (GA4) + batched events to Firestore
  src/store-config.ts    one request for the store config, with bundled fallback
  src/backend/           Firestore realtime backend, and a local one for offline use
  src/ui/                React widgets: stories, viewer, live room, product cards
  src/debug/inspector.ts the debug panel
apps/web/              demo store (Lumen) + Studio
scripts/seed.ts        writes the store configs to Firestore
firestore.rules        security rules (validated chat, +1-only hearts, event shape checks)
firebase.json          hosting, CORS and cache headers
```

## Run it locally

Requires Node.js 24 or newer.

```bash
npm install
npm run dev
```

The store runs at http://localhost:5173 and Studio at http://localhost:5173/studio/.

Without Firebase settings, everything still works with a local backend that syncs between tabs of the same browser. To use Firestore:

1. Create a Firebase project with Firestore, and a web app in it.
2. Copy `.env.example` to `.env.local` and fill in the web app config. These values are public identifiers, not secrets; access is controlled by `firestore.rules`.
3. Run `npm run seed` to write the store configs to your Firestore.
4. To deploy, put your project ID in `.firebaserc`, sign in with `npx firebase-tools login`, and run `npm run deploy`.

| Script | What it does |
| --- | --- |
| `npm run dev` | Builds the SDK in development mode (readable names in React DevTools), rebuilds it on save, and starts the dev server |
| `npm run build` | Production build of the SDK and the web app |
| `npm run preview` | Production build, served locally |
| `npm run typecheck` | Type-checks both packages |
| `npm run seed` | Writes store configs to Firestore |
| `npm run deploy` | Builds and deploys Hosting and the Firestore rules |

## Debugging

- Add `?storyshop_debug` to any page URL with the SDK (or `data-debug` on the script tag) to open the inspector: the loader timeline, what the SDK downloaded and when, and every analytics event.
- `npm run dev` builds an unminified SDK with source maps, so React DevTools and breakpoints show the real code.

## Before production

This is a demo. A real version would add:

- Firebase Auth for Studio, with security rules that only let a store's own team change its config and live show (Studio writes are open in the demo).
- App Check, so only the real SDK can write events.
- An analytics pipeline (an endpoint, a queue, a warehouse) instead of writing events straight to Firestore.
- Error tracking with private source maps, automated tests, and versioned, gradual SDK releases with quick rollback.

## Credits

Demo videos from [Mixkit](https://mixkit.co) and photos from [Pexels](https://www.pexels.com). The `parfois` store config links to product images and videos on parfois.com only to show the SFCC integration; this project isn't affiliated with Parfois.
