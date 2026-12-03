import { useState } from 'react';
import type { StoreConfig } from '@storyshop/sdk/types';

const SDK_URL = () => `${location.origin}/sdk/storyshop.js`;

function Code({ code, label }: { code: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="st-code">
      <div className="st-code__bar">
        <span>{label}</span>
        <button
          className="st-link"
          onClick={() => {
            void navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? 'Copied ✓' : 'Copy'}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function Embed({ store }: { store: StoreConfig }) {
  const embeds = Object.values(store.embeds);
  const script = `<script type="module" src="${SDK_URL()}" data-store="${store.id}" async></script>`;
  const placeholders = embeds.map((e) => `<div data-storyshop="${e.id}"></div>  <!-- ${e.type}: ${e.title} -->`).join('\n');
  const inject = `/* Paste in DevTools console on ${store.id === 'parfois' ? 'https://www.parfois.com/es/es/home/' : 'any page'} */
(() => {
  const s = document.createElement('script');
  s.type = 'module';
  s.src = '${SDK_URL()}';
  s.dataset.store = '${store.id}';
  s.dataset.debug = '';   // shows the Storyshop inspector
  document.head.append(s);
})();`;
  const adapter = `// Optional: plug your own cart into Storyshop
addEventListener('storyshop:ready', () => {
  Storyshop.setCartAdapter({
    name: 'my-cart',
    async add({ product, size, qty, storyId }) {
      await myCart.add(product.variants?.[size] ?? product.id, qty);
      return { count: myCart.count() };
    },
    checkout: () => 'in-video', // or navigate yourself and return 'redirect'
  });
});

// Listen to anything (or use GTM triggers on the dataLayer events)
Storyshop.on('add_to_cart', (line) => console.log('added from video', line));
Storyshop.on('purchase', (order) => console.log('order from video', order));`;

  return (
    <div className="st-embed">
      <section className="st-card">
        <h3>1. Add the SDK to every page</h3>
        <p className="st-muted">~4.5 KB gzipped, async, never blocks rendering. Everything heavy is lazy-loaded when a widget scrolls into view.</p>
        <Code label="<head>" code={script} />
      </section>

      <section className="st-card">
        <h3>2. Place widgets</h3>
        <p className="st-muted">Space is reserved up front (no layout shift). Each widget renders in its own Shadow DOM.</p>
        <Code label="HTML" code={placeholders} />
        {embeds.some((e) => e.placement) && (
          <p className="st-note">
            <b>Remote placement is on for this store:</b> {embeds.filter((e) => e.placement).map((e) => `${e.id} → ${e.placement!.selectors[0]} (${e.placement!.position})`).join('; ')}. The SDK inserts the placeholders itself, so the merchant doesn't change any code.
          </p>
        )}
      </section>

      <section className="st-card">
        <h3>3. Platform notes</h3>
        <div className="st-platforms">
          <div className={store.platform === 'shopify' ? 'is-on' : ''}>
            <b>Shopify</b>
            <p>Script in <code>theme.liquid</code> before <code>&lt;/head&gt;</code>, placeholder via a Custom Liquid section. Built-in adapter uses the Ajax Cart API (<code>/cart/add.js</code>) with variant ids.</p>
          </div>
          <div className={store.platform === 'tiendanube' ? 'is-on' : ''}>
            <b>Tiendanube</b>
            <p>Script via <em>Configuración → Códigos externos</em>. Same event contract; the theme's cart listens to <code>storyshop:add_to_cart</code> (native adapter is a TODO).</p>
          </div>
          <div className={store.platform === 'sfcc' ? 'is-on' : ''}>
            <b>Salesforce Commerce Cloud</b>
            <p>ISML include in <code>htmlHead.isml</code> or a Page Designer component. Built-in SFRA adapter posts to <code>Cart-AddProduct</code> with the variant pid and refreshes the mini-cart.</p>
          </div>
          <div className={store.platform === 'demo' ? 'is-on' : ''}>
            <b>Custom site</b>
            <p>Use <code>Storyshop.setCartAdapter()</code> (below) or just listen to the DOM events.</p>
          </div>
        </div>
        <Code label="JavaScript API" code={adapter} />
      </section>

      <section className="st-card">
        <h3>Try it on a live site</h3>
        <p className="st-muted">
          Injects the SDK into a page you have open, the same way a merchant's script tag would. {store.id === 'parfois' && 'On parfois.com it uses the real SFCC cart.'}
        </p>
        <Code label="DevTools console" code={inject} />
      </section>
    </div>
  );
}
