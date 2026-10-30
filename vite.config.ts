import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { build } from 'esbuild';
import { createReadStream } from 'node:fs';
import { modelMiddleware } from './server/model.ts';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const middleware = modelMiddleware(process.env.MODEL_PATH || env.MODEL_PATH || '');
  const headers = {
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Embedder-Policy': 'require-corp',
  };
  const buildModelWorker = () => build({
    entryPoints: ['src/model.worker.ts'], outfile: 'public/runtime/model-worker.js',
    bundle: true, format: 'iife', platform: 'browser', target: 'es2022',
    // LiteRT-LM's WASM loader uses importScripts, which requires a classic worker.
    sourcemap: false, minify: true,
  });
  return {
    plugins: [react(), {
      name: 'local-gemma-model',
      async buildStart() { await buildModelWorker(); },
      configureServer(server) {
        server.middlewares.use(middleware);
        // Vite scans public files before buildStart. Serve the generated worker
        // explicitly so a clean checkout works on its very first dev launch.
        server.middlewares.use('/runtime/model-worker.js', (_req, res) => {
          for (const [key, value] of Object.entries(headers)) res.setHeader(key, value);
          res.setHeader('Content-Type', 'text/javascript');
          res.setHeader('Cache-Control', 'no-store');
          createReadStream('public/runtime/model-worker.js').on('error', () => { res.statusCode = 404; res.end(); }).pipe(res);
        });
        server.watcher.on('change', async file => {
          if (/src[\\/](model\.worker\.ts|core[\\/].*\.ts)$/.test(file)) await buildModelWorker();
        });
      },
      configurePreviewServer(server) { server.middlewares.use(middleware); },
    }],
    server: { host: '127.0.0.1', port: 5173, strictPort: true, headers },
    preview: { host: '127.0.0.1', port: 4173, strictPort: true, headers },
    optimizeDeps: { exclude: ['@litert-lm/core'] },
  };
});
