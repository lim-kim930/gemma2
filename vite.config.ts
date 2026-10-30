import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { build } from 'esbuild';
import { createReadStream } from 'node:fs';
import { readdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { modelMiddleware } from './server/model.ts';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const isCloudflarePages = process.env.CF_PAGES === '1' || mode === 'cf';
  const wasmCdnUrl = env.VITE_WASM_URL || process.env.VITE_WASM_URL || (isCloudflarePages ? 'https://cdn.jsdelivr.net/npm/@litert-lm/core@0.18.0/wasm/' : '');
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
    define: {
      '__WASM_URL__': JSON.stringify(wasmCdnUrl),
    },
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
      async closeBundle() {
        if (isCloudflarePages) {
          const runtimeDir = resolve('dist/runtime');
          try {
            const files = await readdir(runtimeDir);
            let cleaned = 0;
            for (const file of files) {
              if (file.endsWith('.wasm')) {
                await rm(resolve(runtimeDir, file));
                cleaned++;
              }
            }
            if (cleaned > 0) {
              console.log(`⚡ [Cloudflare Pages] 已成功移除 dist/runtime/*.wasm (${cleaned} 个文件)，确保全站静态资产均 < 25MB`);
            }
          } catch {
            // ignore
          }
        }
      },
    }],
    server: { host: '127.0.0.1', port: 5173, strictPort: true, headers },
    preview: { host: '127.0.0.1', port: 4173, strictPort: true, headers },
    optimizeDeps: { exclude: ['@litert-lm/core'] },
  };
});
