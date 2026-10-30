import { useEffect, useState, useCallback, useRef } from 'react';
import type { MachineSpec, ModelProgress } from '../types';
import type { SketchDocument } from '../document/parts';
import type { AppearancePlan } from '../appearance/proposals';
import { loadLastSelectedModel } from './modelStorage';

export interface ChatRequestOptions {
  requestId?: string;
  prompt: string;
  systemPrompt?: string;
  enableThinking?: boolean;
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  topK?: number;
  seed?: number;
  message?: string;
  onToken?: (token: string) => void;
}

export interface ChatResponse {
  requestId: string;
  output: string;
  seconds: number;
}

export interface ModelCallLog {
  id: string;
  timestamp: number;
  type: 'chat' | 'generate' | 'appearance';
  title: string;
  systemPrompt?: string;
  prompt: string;
  enableThinking?: boolean;
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  topK?: number;
  seed?: number;
  status: 'streaming' | 'success' | 'error' | 'cancelled';
  output: string;
  thinking?: string;
  speech?: string;
  seconds?: number;
  error?: string;
  isManualSpeech?: boolean;
}

export function extractThinkingAndSpeech(raw: string): { thinking?: string; speech: string } {
  if (!raw) return { speech: '' };

  // Match closed <thought>...</thought> or <think>...</think>
  const closedMatch = raw.match(/<(?:thought|think)>([\s\S]*?)<\/(?:thought|think)>/i);
  if (closedMatch) {
    const thinking = closedMatch[1].trim();
    const speech = raw.replace(/<(?:thought|think)>[\s\S]*?<\/(?:thought|think)>/gi, '').trim();
    return { thinking: thinking || undefined, speech };
  }

  // Match unclosed <thought>... or <think>... (streaming)
  const openMatch = raw.match(/<(?:thought|think)>([\s\S]*)$/i);
  if (openMatch) {
    const thinking = openMatch[1].trim();
    return { thinking: thinking || undefined, speech: '' };
  }

  // Match native Gemma channel <|channel>thought...<channel|>
  const channelMatch = raw.match(/<\|channel>thought\s*([\s\S]*?)<channel\|>/i);
  if (channelMatch) {
    const thinking = channelMatch[1].trim();
    const speech = raw.replace(/<\|channel>thought[\s\S]*?<channel\|>/gi, '').trim();
    return { thinking: thinking || undefined, speech };
  }

  // Match unclosed native Gemma channel <|channel>thought... (streaming)
  const openChannelMatch = raw.match(/<\|channel>thought\s*([\s\S]*)$/i);
  if (openChannelMatch) {
    const thinking = openChannelMatch[1].trim();
    return { thinking: thinking || undefined, speech: '' };
  }

  // Match orphan close tag (e.g. thought text ending with </thought> or </think>)
  const orphanClose = raw.match(/([\s\S]*?)(?:<\/thought>|<channel\|>|<\/think>)([\s\S]*)/i);
  if (orphanClose) {
    const thinking = orphanClose[1].replace(/^(?:<thought>|<think>|<\|channel>thought\s*)/i, '').trim();
    const speech = orphanClose[2].trim();
    return { thinking: thinking || undefined, speech };
  }

  return { speech: raw };
}

type Listener = {
  onProgress?: (progress: ModelProgress) => void;
  onLoaded?: (loaded: boolean) => void;
  onToken?: (token: string) => void;
  onResult?: (spec: MachineSpec, seconds: number) => void;
  onAppearanceResult?: (plan: AppearancePlan, seconds: number) => void;
  onChatToken?: (requestId: string, token: string) => void;
  onChatResult?: (requestId: string, output: string, seconds: number) => void;
  onError?: (error: Error) => void;
  onLogsChange?: (logs: ModelCallLog[]) => void;
  onGpuChange?: (gpu: string) => void;
};

class GemmaModelBridge {
  private worker: Worker | null = null;
  private listeners = new Set<Listener>();
  private pendingChatPromises = new Map<string, {
    resolve: (res: ChatResponse) => void;
    reject: (err: Error) => void;
    onToken?: (token: string) => void;
  }>();
  private chatQueue: Promise<unknown> = Promise.resolve();
  private logs: ModelCallLog[] = [];
  private activeLogId: string | null = null;

  public state: ModelProgress = { status: 'idle', message: '模型尚未加载' };
  public loaded = false;
  public latestOutput = '';
  public gpu = '检测中';

  constructor() {
    this.detectGpu();
  }

  private async detectGpu() {
    if (typeof window === 'undefined') return;
    const gpuApi = (navigator as unknown as {
      gpu?: {
        requestAdapter(options: { powerPreference: string }): Promise<any>;
      };
    }).gpu;

    if (!gpuApi) {
      this.gpu = '不可用 (浏览器不支持 WebGPU)';
      this.notify(l => l.onGpuChange?.(this.gpu));
      return;
    }

    try {
      const adapter = await gpuApi.requestAdapter({ powerPreference: 'high-performance' });
      if (!adapter) {
        this.gpu = '无可用 WebGPU 显卡';
      } else {
        let info = adapter.info;
        if (!info && typeof adapter.requestAdapterInfo === 'function') {
          try {
            info = await adapter.requestAdapterInfo();
          } catch {}
        }
        const name =
          info?.description ||
          [info?.vendor, info?.architecture].filter(Boolean).join(' ') ||
          'WebGPU 硬件加速适配器';
        this.gpu = name;
      }
    } catch {
      this.gpu = 'WebGPU 适配器不可用';
    }
    this.notify(l => l.onGpuChange?.(this.gpu));
  }

  public getLogs(): ModelCallLog[] {
    return [...this.logs];
  }

  public clearLogs(): void {
    this.logs = [];
    this.notify(l => l.onLogsChange?.([]));
  }

  public addLog(log: ModelCallLog) {
    this.logs = [log, ...this.logs.slice(0, 49)];
    this.notify(l => l.onLogsChange?.(this.getLogs()));
  }

  public updateLog(id: string, patch: Partial<ModelCallLog>) {
    let updated = false;
    this.logs = this.logs.map(log => {
      if (log.id === id) {
        updated = true;
        const merged = { ...log, ...patch };
        if (patch.output !== undefined) {
          const parsed = extractThinkingAndSpeech(patch.output);
          merged.thinking = parsed.thinking;
          if (patch.speech !== undefined) {
            merged.speech = patch.speech;
          } else if (!log.isManualSpeech) {
            merged.speech = parsed.speech;
          }
        } else if (patch.speech !== undefined) {
          merged.speech = patch.speech;
        }
        return merged;
      }
      return log;
    });
    if (updated) {
      this.notify(l => l.onLogsChange?.(this.getLogs()));
    }
  }

  public updateLogSpeech(id: string, speech: string): void {
    let updated = false;
    this.logs = this.logs.map(log => {
      if (log.id === id) {
        updated = true;
        return { ...log, speech, isManualSpeech: true };
      }
      return log;
    });
    if (updated) {
      this.notify(l => l.onLogsChange?.(this.getLogs()));
    }
  }

  public getWorker(): Worker {
    if (this.worker) return this.worker;
    const worker = new Worker(`${import.meta.env.BASE_URL}runtime/model-worker.js`);
    worker.onmessage = ({ data }) => {
      if (data.type === 'progress') {
        this.state = data.payload;
        this.notify(l => l.onProgress?.(data.payload));
      }
      if (data.type === 'loaded') {
        this.loaded = true;
        this.state = data.payload;
        this.notify(l => {
          l.onLoaded?.(true);
          l.onProgress?.(data.payload);
        });
      }
      if (data.type === 'token') {
        this.latestOutput = data.payload;
        this.notify(l => l.onToken?.(data.payload));
        if (this.activeLogId) {
          this.updateLog(this.activeLogId, { output: data.payload });
        }
      }
      if (data.type === 'result') {
        this.state = { status: 'ready', message: `结构已生成 · ${data.payload.seconds.toFixed(1)}s` };
        this.notify(l => {
          l.onProgress?.(this.state);
          l.onResult?.(data.payload.spec, data.payload.seconds);
        });
        if (this.activeLogId) {
          this.updateLog(this.activeLogId, {
            status: 'success',
            output: data.payload.output || this.latestOutput,
            seconds: data.payload.seconds,
          });
        }
      }
      if (data.type === 'appearanceResult') {
        this.state = { status: 'ready', message: `造型方案已生成 · ${data.payload.seconds.toFixed(1)}s` };
        this.notify(l => {
          l.onProgress?.(this.state);
          l.onAppearanceResult?.(data.payload.plan, data.payload.seconds);
        });
        if (this.activeLogId) {
          this.updateLog(this.activeLogId, {
            status: 'success',
            output: this.latestOutput,
            seconds: data.payload.seconds,
          });
        }
      }
      if (data.type === 'chatToken') {
        const { requestId, text } = data.payload;
        const pending = this.pendingChatPromises.get(requestId);
        if (pending?.onToken) pending.onToken(text);
        this.notify(l => l.onChatToken?.(requestId, text));
        this.updateLog(requestId, { output: text });
      }
      if (data.type === 'chatResult') {
        const { requestId, output, seconds } = data.payload;
        this.state = { status: 'ready', message: `Gemma 已就绪 · 推理完成 (${seconds.toFixed(1)}s)` };
        this.notify(l => {
          l.onProgress?.(this.state);
          l.onChatResult?.(requestId, output, seconds);
        });
        this.updateLog(requestId, {
          status: 'success',
          output,
          seconds,
        });
        const pending = this.pendingChatPromises.get(requestId);
        if (pending) {
          pending.resolve({ requestId, output, seconds });
          this.pendingChatPromises.delete(requestId);
        }
      }
      if (data.type === 'cancelled') {
        this.state = data.payload;
        this.notify(l => l.onProgress?.(data.payload));
        if (this.activeLogId) {
          this.updateLog(this.activeLogId, { status: 'cancelled' });
        }
        for (const [id, p] of this.pendingChatPromises) {
          this.updateLog(id, { status: 'cancelled' });
          p.reject(new Error('用户已取消推理'));
        }
        this.pendingChatPromises.clear();
      }
      if (data.type === 'error') {
        this.loaded = Boolean(data.payload.loaded);
        this.state = data.payload;
        const err = new Error(data.payload.message || 'Worker Error');
        if (this.activeLogId) {
          this.updateLog(this.activeLogId, { status: 'error', error: data.payload.message });
        }
        this.notify(l => {
          l.onLoaded?.(this.loaded);
          l.onProgress?.(data.payload);
          l.onError?.(err);
        });
        for (const [id, p] of this.pendingChatPromises) {
          this.updateLog(id, { status: 'error', error: data.payload.message });
          p.reject(err);
        }
        this.pendingChatPromises.clear();
      }
    };

    worker.onerror = (event) => {
      const err = new Error(event.message || '模型 Worker 异常');
      this.state = { status: 'error', message: err.message };
      this.loaded = false;
      if (this.activeLogId) {
        this.updateLog(this.activeLogId, { status: 'error', error: err.message });
      }
      this.notify(l => {
        l.onLoaded?.(false);
        l.onProgress?.(this.state);
        l.onError?.(err);
      });
      for (const [id, p] of this.pendingChatPromises) {
        this.updateLog(id, { status: 'error', error: err.message });
        p.reject(err);
      }
      this.pendingChatPromises.clear();
      worker.terminate();
      this.worker = null;
    };

    this.worker = worker;
    return worker;
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(fn: (listener: Listener) => void) {
    for (const listener of this.listeners) {
      try {
        fn(listener);
      } catch (e) {
        console.error('Bridge listener error:', e);
      }
    }
  }

  public async load(file?: File) {
    let targetFile = file;
    if (!targetFile) {
      try {
        const saved = await loadLastSelectedModel();
        if (saved) {
          targetFile = saved;
        }
      } catch {
        // ignore
      }
    }
    this.state = { status: 'loading', message: '准备本地模型…', progress: 0 };
    this.latestOutput = '';
    this.loaded = false;
    this.notify(l => {
      l.onLoaded?.(false);
      l.onProgress?.(this.state);
    });
    this.getWorker().postMessage({ type: 'load', file: targetFile });
  }

  public unload() {
    this.worker?.terminate();
    this.worker = null;
    this.loaded = false;
    this.latestOutput = '';
    this.chatQueue = Promise.resolve();
    this.state = { status: 'idle', message: '模型已卸载，GPU 资源已释放。' };
    this.notify(l => {
      l.onLoaded?.(false);
      l.onProgress?.(this.state);
    });
    for (const [id, p] of this.pendingChatPromises) {
      p.reject(new Error('模型已卸载'));
    }
    this.pendingChatPromises.clear();
  }

  public cancel() {
    this.worker?.postMessage({ type: 'cancel' });
  }

  public generateMachine(prompt: string, base: MachineSpec) {
    this.latestOutput = '';
    this.state = { status: 'generating', message: '正在分析手绘结构…' };
    const id = `gen_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    this.activeLogId = id;
    this.addLog({
      id,
      timestamp: Date.now(),
      type: 'generate',
      title: '神笔机关师 · 物理结构生成',
      prompt,
      status: 'streaming',
      output: '',
    });
    this.notify(l => l.onProgress?.(this.state));
    this.getWorker().postMessage({ type: 'generate', prompt, base });
  }

  public interpretAppearance(prompt: string, document: SketchDocument) {
    this.latestOutput = '';
    this.state = { status: 'generating', message: '正在理解草图造型…' };
    const id = `app_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    this.activeLogId = id;
    this.addLog({
      id,
      timestamp: Date.now(),
      type: 'appearance',
      title: '神笔机关师 · 造型意图理解',
      prompt,
      status: 'streaming',
      output: '',
    });
    this.notify(l => l.onProgress?.(this.state));
    this.getWorker().postMessage({ type: 'appearance', prompt, document });
  }

  public chat(options: ChatRequestOptions): Promise<ChatResponse> {
    const run = (): Promise<ChatResponse> => {
      const worker = this.getWorker();
      const requestId = options.requestId || `req_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      this.activeLogId = requestId;
      this.addLog({
        id: requestId,
        timestamp: Date.now(),
        type: 'chat',
        title: options.message || '大模型对话推理',
        systemPrompt: options.systemPrompt,
        prompt: options.prompt,
        enableThinking: options.enableThinking,
        maxTokens: options.maxTokens,
        temperature: options.temperature ?? (options.enableThinking ? 1.0 : 0.7),
        topP: options.topP ?? 0.95,
        topK: options.topK ?? 64,
        seed: options.seed,
        status: 'streaming',
        output: '',
      });
      this.state = { status: 'generating', message: options.message || 'Gemma 正在思考…' };
      this.notify(l => l.onProgress?.(this.state));

      return new Promise<ChatResponse>((resolve, reject) => {
        this.pendingChatPromises.set(requestId, {
          resolve,
          reject,
          onToken: options.onToken,
        });

        worker.postMessage({
          type: 'chat',
          requestId,
          prompt: options.prompt,
          systemPrompt: options.systemPrompt,
          enableThinking: options.enableThinking,
          maxTokens: options.maxTokens,
          temperature: options.temperature,
          topP: options.topP,
          topK: options.topK,
          seed: options.seed,
          message: options.message,
        });
      });
    };

    const task = this.chatQueue.then(run, run);
    this.chatQueue = task.catch(() => {});
    return task;
  }
}

export const gemmaBridge = new GemmaModelBridge();

export function useSharedGemma() {
  const [state, setState] = useState<ModelProgress>(gemmaBridge.state);
  const [loaded, setLoaded] = useState(gemmaBridge.loaded);
  const [output, setOutput] = useState(gemmaBridge.latestOutput);
  const [gpu, setGpu] = useState(gemmaBridge.gpu);
  const [logs, setLogs] = useState<ModelCallLog[]>(gemmaBridge.getLogs());

  useEffect(() => {
    setGpu(gemmaBridge.gpu);
    const unsubscribe = gemmaBridge.subscribe({
      onProgress: setState,
      onLoaded: setLoaded,
      onToken: setOutput,
      onLogsChange: setLogs,
      onGpuChange: setGpu,
    });
    return unsubscribe;
  }, []);

  const load = useCallback((file?: File) => gemmaBridge.load(file), []);
  const unload = useCallback(() => gemmaBridge.unload(), []);
  const cancel = useCallback(() => gemmaBridge.cancel(), []);
  const chat = useCallback((opts: ChatRequestOptions) => gemmaBridge.chat(opts), []);
  const clearLogs = useCallback(() => gemmaBridge.clearLogs(), []);

  return {
    state,
    loaded,
    output,
    gpu,
    logs,
    clearLogs,
    load,
    unload,
    cancel,
    chat,
    bridge: gemmaBridge,
  };
}

export function formatModelDisplayName(name?: string): string {
  if (!name) return 'LiteRT-LM Gemma';
  const clean = name.replace(/\.litertlm$/i, '');
  const m = clean.match(/gemma(?:[-_](\d+))?[-_]([0-9a-zA-Z]+b)/i);
  if (m) {
    const ver = m[1] ? ` ${m[1]}` : '';
    const size = m[2].toUpperCase();
    return `Gemma${ver} ${size}`;
  }
  if (/gemma/i.test(clean)) {
    return 'LiteRT-LM Gemma';
  }
  return 'LiteRT-LM Gemma';
}
