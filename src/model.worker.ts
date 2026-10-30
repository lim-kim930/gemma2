import { Backend, Engine, SamplerType, loadLiteRtLm } from '@litert-lm/core';
import type { Conversation } from '@litert-lm/core';
import { SYSTEM_PROMPT } from './core/prompt';
import { parseMachineOutput } from './core/schema';
import { APPEARANCE_SYSTEM_PROMPT } from './core/appearance/prompt';
import { parseAppearanceOutput } from './core/appearance/proposals';
import { validateDocument } from './core/scene/schema';

declare const __WASM_URL__: string | undefined;

const DEFAULT_CDN_WASM_URL = 'https://cdn.jsdelivr.net/npm/@litert-lm/core@0.18.0/wasm/';

async function resolveWasmRuntimeUrl(): Promise<string> {
  if (typeof __WASM_URL__ !== 'undefined' && __WASM_URL__) {
    return __WASM_URL__;
  }
  const localUrl = new URL('./', self.location.href).href;
  try {
    const probe = await fetch(new URL('litertlm_wasm_internal.js', localUrl).href, { method: 'HEAD' });
    if (probe.ok) return localUrl;
  } catch {
    // Probe failed or file not present (e.g. Cloudflare Pages deploy), fallback to CDN
  }
  return DEFAULT_CDN_WASM_URL;
}

let engine: Engine | undefined;
let conversation: Conversation | undefined;
let runtimeLoaded = false;
let busy = false;
let cancelled = false;
const send = (type: string, payload: unknown) => self.postMessage({ type, payload });

self.onmessage = async ({ data }) => {
  if (data.type === 'cancel') { cancelled = true; conversation?.cancel(); return; }
  if (busy) {
    send('error', { status: 'error', message: 'Worker 正在执行其他推理任务，请稍后再试。', loaded: Boolean(engine) });
    return;
  }
  busy = true;
  try {
    if (data.type === 'load') {
      if (engine) { await engine.delete(); engine = undefined; }
      if (!('gpu' in navigator)) throw new Error('此浏览器没有 WebGPU。请使用开启硬件加速的新版 Chrome / Edge，并通过 localhost 打开。');
      send('progress', { status: 'loading', message: '准备 WebGPU 与 WASM 运行时…', progress: 0 });
      if (!runtimeLoaded) {
        const wasmUrl = data.wasmUrl || await resolveWasmRuntimeUrl();
        const base = wasmUrl.endsWith('/') ? wasmUrl : wasmUrl + '/';
        // Explicitly intercept locateFile on Emscripten Module so WASM binary
        // is fetched from base (e.g. CDN), NOT from self.location.href host.
        (self as any).Module = {
          locateFile: (path: string) => new URL(path, base).href,
        };
        await loadLiteRtLm(wasmUrl);
        runtimeLoaded = true;
      }
      let source: ReadableStream<Uint8Array>;
      let total: number;
      if (data.file) { source = (data.file as File).stream(); total = data.file.size; }
      else {
        const response = await fetch('/api/model');
        if (!response.ok || !response.body) throw new Error('本地模型读取失败，请检查 MODEL_PATH 或手动选择模型文件。');
        source = response.body;
        total = Number(response.headers.get('Content-Length'));
      }
      let bytes = 0, last = 0;
      const measured = source.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, controller) {
          bytes += chunk.byteLength;
          if (performance.now() - last > 250 || bytes >= total) {
            const progress = total ? Math.min(1,bytes / total) : 0;
            send('progress', { status: 'loading', progress, message: progress >= .999 ? '权重已读取，正在编译 GPU 计算图…' : `读取模型 ${(bytes / 1e9).toFixed(2)} / ${(total / 1e9).toFixed(2)} GB` });
            last = performance.now();
          }
          controller.enqueue(chunk);
        },
      }));
      engine = await Engine.create({
        model: measured,
        // The user's -web.litertlm file uses the legacy streamed WebGPU backend.
        backend: Backend.GPU_ARTISAN,
        mainExecutorSettings: { maxNumTokens: 8192 },
        benchmarkEnabled: true,
      });
      send('loaded', { status: 'ready', message: 'LiteRT-LM Gemma · WebGPU 已就绪', progress: 1 });
    }
    if (data.type === 'generate'||data.type==='appearance') {
      if (!engine) throw new Error('请先加载本地 Gemma 模型。');
      cancelled = false;
      send('progress', { status: 'generating', message: 'Gemma 正在理解结构与连接关系…' });
      conversation = await engine.createConversation({
        preface: { messages: [{ role: 'system', content: data.type==='appearance'?APPEARANCE_SYSTEM_PROMPT:SYSTEM_PROMPT }], extra_context: { enable_thinking: false } },
        sessionConfig: { maxOutputTokens: 1536, samplerParams: { type: SamplerType.GREEDY } },
      });
      const start = performance.now();
      let output = '';
      const reader = conversation.sendMessageStreaming(data.prompt).getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (cancelled) { await reader.cancel(); break; }
          if (typeof value.content === 'string') output += value.content;
          else for (const item of value.content ?? []) if (item.type === 'text') output += item.text;
          send('token', output);
        }
      } finally { reader.releaseLock(); }
      if (cancelled) send('cancelled', { status: 'ready', message: '已取消生成，模型仍然就绪。' });
      else {
        if(data.type==='appearance')send('appearanceResult',{plan:parseAppearanceOutput(output,validateDocument(data.document)),seconds:(performance.now()-start)/1000});
        else {
          const spec = parseMachineOutput(output,data.base);
          send('result', { spec, output, seconds: (performance.now() - start) / 1000 });
        }
      }
    }
    if (data.type === 'chat') {
      if (!engine) throw new Error('请先加载本地 Gemma 模型。');
      cancelled = false;
      send('progress', { status: 'generating', message: data.message || 'Gemma 正在思考…' });
      conversation = await engine.createConversation({
        preface: {
          messages: [{ role: 'system', content: data.systemPrompt || '你是一位风趣、机智且富有创意的游戏主持人。' }],
          extra_context: { enable_thinking: Boolean(data.enableThinking) }
        },
        sessionConfig: {
          maxOutputTokens: data.maxTokens || 4096,
          samplerParams: { type: SamplerType.GREEDY },
        },
      });
      const start = performance.now();
      let output = '';
      let activeChannel: string | null = null;
      const reader = conversation.sendMessageStreaming(data.prompt).getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (cancelled) { await reader.cancel(); break; }

          // 1. Process multi-channel tokens (LiteRT-LM routes thinking into value.channels when enable_thinking is true)
          if (value?.channels && typeof value.channels === 'object') {
            for (const [chName, chContent] of Object.entries(value.channels)) {
              if (typeof chContent === 'string' && chContent) {
                if (chName === 'thought' || chName === 'thinking') {
                  if (activeChannel !== chName) {
                    output += '<thought>';
                    activeChannel = chName;
                  }
                  output += chContent;
                } else {
                  if (activeChannel) {
                    output += `</${activeChannel}>`;
                    activeChannel = null;
                  }
                  output += chContent;
                }
              }
            }
          }

          // 2. Process primary content
          let contentChunk = '';
          if (typeof value?.content === 'string') {
            contentChunk = value.content;
          } else if (Array.isArray(value?.content)) {
            for (const item of value.content) {
              if (item && typeof item === 'object' && item.type === 'text' && typeof item.text === 'string') {
                contentChunk += item.text;
              }
            }
          }

          if (contentChunk) {
            if (activeChannel) {
              output += `</${activeChannel}>`;
              activeChannel = null;
            }
            output += contentChunk;
          }

          send('chatToken', { requestId: data.requestId, text: output });
        }
      } finally {
        if (activeChannel) {
          output += `</${activeChannel}>`;
          activeChannel = null;
        }
        reader.releaseLock();
      }
      if (cancelled) send('cancelled', { status: 'ready', message: '已取消生成，模型仍然就绪。' });
      else {
        send('chatResult', { requestId: data.requestId, output, seconds: (performance.now() - start) / 1000 });
      }
    }
  } catch (error) {
    send('error', { status: 'error', message: error instanceof Error ? error.message : String(error), loaded: Boolean(engine) });
  } finally {
    if (conversation) { try { await conversation.delete(); } catch { /* A GPU device failure can invalidate the conversation. */ } conversation = undefined; }
    busy = false;
  }
};
