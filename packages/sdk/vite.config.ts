import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Builds the SDK like a vendor CDN bundle:
 *   storyshop.js          – tiny entry/loader (no React, no Firebase)
 *   chunks/*.js           – lazy chunks (React widgets, Firestore realtime, hls.js, inspector)
 * Output goes straight into the web app's public/sdk folder, so the demo store loads the
 * exact production artifact, the same way a merchant site would.
 *
 * `--mode development` (used by `npm run dev`) builds a debuggable SDK instead: no minification,
 * so React DevTools shows real component names, and React's development build with its warnings.
 */
export default defineConfig(({ mode }) => {
  const dev = mode === 'development';
  return {
    plugins: [react()],
    envDir: '../..',
    // Library mode keeps process.env.* untouched; React needs it replaced for the browser.
    define: { 'process.env.NODE_ENV': JSON.stringify(dev ? 'development' : 'production') },
    build: {
      outDir: '../../apps/web/public/sdk',
      emptyOutDir: true,
      target: 'es2020',
      sourcemap: true,
      minify: !dev,
      lib: {
        entry: 'src/loader.ts',
        formats: ['es'],
        fileName: () => 'storyshop.js',
      },
      rolldownOptions: {
        output: { chunkFileNames: 'chunks/[name]-[hash].js', minify: !dev },
      },
    },
  };
});
