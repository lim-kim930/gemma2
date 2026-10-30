import { createReadStream, existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';

const CONFIG_FILE = resolve(process.cwd(), '.local', 'model-path.txt');

export function getActiveModelPath(fallbackPath = ''): string {
  try {
    if (existsSync(CONFIG_FILE)) {
      const saved = readFileSync(CONFIG_FILE, 'utf-8').trim();
      if (saved) return saved;
    }
  } catch {}
  return process.env.MODEL_PATH || fallbackPath || '';
}

export function setActiveModelPath(newPath: string): void {
  const dir = resolve(process.cwd(), '.local');
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  writeFileSync(CONFIG_FILE, newPath.trim(), 'utf-8');
}

export function parseRange(header: string, size: number): { start: number; end: number } | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2])) return null;
  let start: number;
  let end: number;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return null;
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  }
  return Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && start < size && end >= start
    ? { start, end } : null;
}

export function modelMiddleware(defaultModelPath = '') {
  let currentModelPath = getActiveModelPath(defaultModelPath);

  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const path = req.url?.split('?')[0];
    if (path !== '/api/model' && path !== '/api/model/info' && path !== '/api/model/path') return next();

    // 允许更新本地模型路径
    if (path === '/api/model/path' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => { body += chunk; });
      req.on('end', async () => {
        try {
          const { path: newPath } = JSON.parse(body || '{}');
          if (!newPath || typeof newPath !== 'string') {
            res.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: '路径不能为空' }));
            return;
          }
          const info = await stat(newPath);
          if (!info.isFile()) throw new Error('指定的路径不是文件');

          setActiveModelPath(newPath);
          currentModelPath = newPath;

          res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({
            name: basename(newPath),
            size: info.size,
            available: true,
            path: newPath,
          }));
        } catch (e: any) {
          res.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({
            error: e?.message || '无法访问该模型文件',
          }));
        }
      });
      return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD, POST' }).end();
      return;
    }

    const host = req.headers.host?.split(':')[0];
    let sameOrigin = true;
    try {
      if (req.headers.origin) sameOrigin = new URL(req.headers.origin).host === req.headers.host;
    } catch {
      sameOrigin = false;
    }
    if (!['localhost', '127.0.0.1', '[::1]'].includes(host ?? '') || !sameOrigin) {
      res.writeHead(403).end();
      return;
    }

    // 每次动态获取最新保存的路径
    currentModelPath = getActiveModelPath(defaultModelPath);

    if (!currentModelPath) {
      if (path?.endsWith('/info')) {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(req.method === 'HEAD' ? undefined : JSON.stringify({
          available: false,
          name: '',
          size: 0,
        }));
        return;
      }
      res.writeHead(404, { 'Content-Type': 'application/json' }).end(JSON.stringify({
        available: false,
        error: '本地未配置模型路径，请点击【选择文件】选择你的 .litertlm 模型文件',
      }));
      return;
    }

    try {
      const info = await stat(currentModelPath);
      if (!info.isFile()) throw new Error('Not a file');
      if (path?.endsWith('/info')) {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(req.method === 'HEAD' ? undefined : JSON.stringify({
          name: basename(currentModelPath),
          size: info.size,
          available: true,
          path: currentModelPath,
        }));
        return;
      }
      const range = req.headers.range ? parseRange(req.headers.range, info.size) : { start: 0, end: info.size - 1 };
      if (!range) { res.writeHead(416, { 'Content-Range': `bytes */${info.size}` }).end(); return; }
      const headers: Record<string, string | number> = {
        'Content-Type': 'application/octet-stream',
        'Content-Length': range.end - range.start + 1,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-store',
        'Cross-Origin-Resource-Policy': 'same-origin',
      };
      if (req.headers.range) headers['Content-Range'] = `bytes ${range.start}-${range.end}/${info.size}`;
      res.writeHead(req.headers.range ? 206 : 200, headers);
      if (req.method === 'HEAD') { res.end(); return; }
      const stream = createReadStream(currentModelPath, range);
      res.on('close', () => stream.destroy());
      stream.on('error', () => res.destroy());
      stream.pipe(res);
    } catch {
      if (!res.headersSent) {
        res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({
          available: false,
          name: '',
          size: 0,
          error: '本地配置的模型文件不存在，请点击【选择文件】重新选择',
        }));
      }
    }
  };
}
