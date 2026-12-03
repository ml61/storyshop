import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

/**
 * The SDK under /sdk/* must be loadable from ANY origin (e.g. injected into parfois.com),
 * exactly like a vendor CDN. Also answers Chrome's Private Network Access preflight
 * so an https site may load it from http://localhost during the demo.
 */
const sdkCors = (): Plugin => {
  const mw = (req: { method?: string }, res: { setHeader(k: string, v: string): void; statusCode: number; end(): void }, next: () => void) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }
    next();
  };
  return {
    name: 'storyshop-sdk-cors',
    configureServer: (server) => void server.middlewares.use(mw),
    configurePreviewServer: (server) => void server.middlewares.use(mw),
  };
};

export default defineConfig({
  plugins: [react(), sdkCors()],
  envDir: '../..',
  server: { port: 5173, cors: true },
  preview: { port: 4173, cors: true },
  build: {
    rolldownOptions: {
      input: { store: here('./index.html'), studio: here('./studio/index.html') },
    },
  },
});
