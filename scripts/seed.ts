/**
 * Seed Firestore with the demo stores (Node.js 24 runs this TypeScript file natively).
 *   npm run seed
 * Writes stores/{id} (products, stories, embeds — one denormalised doc per store) and live/state.
 */
import { initializeApp } from 'firebase/app';
import { doc, initializeFirestore, terminate, writeBatch } from 'firebase/firestore';
import { catalogs, defaultLive } from '../packages/sdk/src/catalog.ts';

process.loadEnvFile('.env.local');

const config = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
};
if (!config.apiKey || !config.projectId) throw new Error('Missing Firebase config in .env.local');

const db = initializeFirestore(initializeApp(config), { ignoreUndefinedProperties: true });

for (const store of Object.values(catalogs)) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'stores', store.id), store);
  batch.set(doc(db, 'stores', store.id, 'live', 'state'), defaultLive(store));
  await batch.commit();
  console.log(`✓ stores/${store.id}: ${store.products.length} products, ${store.stories.length} stories, embeds: ${Object.keys(store.embeds).join(', ')}`);
}

await terminate(db);
console.log(`Seeded project ${config.projectId}.`);
