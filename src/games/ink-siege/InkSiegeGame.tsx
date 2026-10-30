import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Circle,
  Code2,
  Copy,
  Cpu,
  Eraser,
  Gauge,
  Hexagon,
  LoaderCircle,
  Maximize2,
  MousePointer2,
  Pause,
  Pencil,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Settings2,
  Shield,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { Drawing, eventPoint, StrokeArt } from '../../components/Drawing';
import { toMatterSource } from '../../core/codegen';
import { LEVELS, PhysicsWorld } from '../../core/physics';
import type { Level } from '../../core/physics';
import { makePrompt } from '../../core/prompt';
import { buildGeometry, exampleSketch, EXAMPLES } from '../../core/sketch';
import { validateMachine } from '../../core/schema';
import type { Material, Stroke, Tool, WorldStats } from '../../core/types';
import { MATERIAL_COLORS } from '../../core/types';
import { useGemma } from '../../useGemma';
import { PartsPanel } from '../../components/PartsPanel';
import type { PartSpec, SketchDocument } from '../../core/document/parts';
import { groupStrokes, pruneParts } from '../../core/document/parts';
import { compileSketch } from '../../core/scene/compile';
import { validateDocument } from '../../core/scene/schema';
import { importScene } from '../../core/migration/v1';
import type { SceneSpec } from '../../core/scene/types';
import { appearanceExample, separationExample, starterDocument } from '../../core/document/examples';
import { AppearancePanel } from '../../components/AppearancePanel';
import { StyledArt } from '../../components/StyledArt';
import { applyAppearance, proposalsFromPlan, suggestAppearance } from '../../core/appearance/proposals';
import type { AppearanceProposal } from '../../core/appearance/proposals';
import { makeAppearancePrompt } from '../../core/appearance/prompt';

const EMPTY_STATS: WorldStats = { elapsed: 0, damage: 0, hits: 0, bodies: 0, settled: false, displacement: 0 };

function restoreDraft(): { document: SketchDocument; instruction: string; example: string } {
  try {
    const draft = JSON.parse(localStorage.getItem('ink-siege-draft') ?? 'null');
    if (
      (draft?.version === 1 || draft?.version === 2) &&
      typeof draft.instruction === 'string' &&
      typeof draft.example === 'string'
    ) {
      return {
        document: validateDocument(draft.version === 2 ? draft.document : { revision: 0, strokes: draft.strokes, parts: [] }),
        instruction: draft.instruction,
        example: draft.example,
      };
    }
  } catch {
    /* Start from a usable sketch when stored data is unavailable. */
  }
  return { document: { revision: 0, strokes: exampleSketch('catapult'), parts: [] }, instruction: EXAMPLES[0].prompt, example: 'catapult' };
}

function download(name: string, content: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface InkSiegeGameProps {
  onOpenModel?: (pendingAction?: 'generate' | 'appearance') => void;
}

export function InkSiegeGame({ onOpenModel }: InkSiegeGameProps) {
  const [initial] = useState(restoreDraft);
  const [document, setDocument] = useState<SketchDocument>(initial.document);
  const strokes = document.strokes;
  const [selection, setSelection] = useState<string[]>([]);
  const [showColliders, setShowColliders] = useState(false);
  const [released, setReleased] = useState<string[]>([]);
  const [stylePreview, setStylePreview] = useState<{ base: SketchDocument; items: AppearanceProposal[] } | null>(null);
  const [showOriginalArt, setShowOriginalArt] = useState(false);
  const setStrokes = (next: Stroke[]) =>
    setDocument(d => ({ ...d, revision: d.revision + 1, strokes: next, parts: pruneParts(d.parts, next) }));

  const [instruction, setInstruction] = useState(initial.instruction);
  const [example, setExample] = useState(initial.example);
  const [tool, setTool] = useState<Tool>('pen');
  const [material, setMaterial] = useState<Material>('wood');
  const [undo, setUndo] = useState<SketchDocument[]>([]);
  const [redo, setRedo] = useState<SketchDocument[]>([]);
  const [machine, setMachine] = useState<SceneSpec | null>(null);
  const [source, setSource] = useState<'ai' | 'geometry'>('geometry');
  const [phase, setPhase] = useState<'draw' | 'simulate'>('draw');
  const [running, setRunning] = useState(false);
  const [view, setView] = useState<'scene' | 'code'>('scene');
  const [stats, setStats] = useState(EMPTY_STATS);
  const [level, setLevel] = useState<Level>('outpost');
  const [speed, setSpeed] = useState(1);
  const [toast, setToast] = useState('');
  const [copied, setCopied] = useState(false);
  const [generationSeconds, setGenerationSeconds] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<PhysicsWorld | null>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const pending = useRef(false);
  const gestureActive = useRef(false);
  const draftRef = useRef({ strokes, instruction, document });
  draftRef.current = { strokes, instruction, document };
  const generationDocument = useRef<SketchDocument | null>(null);
  const appearanceRequest = useRef<{ document: SketchDocument; selection: string[]; hint: string } | null>(null);
  const pendingAppearance = useRef(false);

  const notify = useCallback((message: string) => setToast(message), []);

  const begin = useCallback((spec: SceneSpec, kind: 'ai' | 'geometry', seconds = 0) => {
    setMachine(spec);
    setSource(kind);
    setPhase('simulate');
    setRunning(true);
    setView('scene');
    setStats(EMPTY_STATS);
    setGenerationSeconds(seconds);
  }, []);

  const gemma = useGemma(
    (spec, seconds) => {
      const requested = generationDocument.current;
      if (!requested || requested.revision !== draftRef.current.document.revision) return;
      try {
        begin(compileSketch(requested, spec), 'ai', seconds);
        notify('机关已生成，开始物理试验。');
      } catch (error) {
        notify((error as Error).message);
      }
    },
    (plan, seconds) => {
      const requested = appearanceRequest.current;
      if (!requested || requested.document.revision !== draftRef.current.document.revision) return;
      try {
        const items = proposalsFromPlan(plan, requested.document, `Gemma 造型理解 · ${seconds.toFixed(1)}s · 请确认部件组合`);
        if (requested.selection.length && items.some(p => p.strokeIds.some(id => !requested.selection.includes(id)))) {
          throw new Error('造型方案引用了圈选范围外的笔画，请重试。');
        }
        compileSketch(applyAppearance(requested.document, items));
        setStylePreview({ base: requested.document, items });
        setShowOriginalArt(false);
        setView('scene');
        notify('造型方案已生成，请预览后应用。');
      } catch (error) {
        notify((error as Error).message);
      }
    }
  );

  const busy = gemma.state.status === 'loading' || gemma.state.status === 'generating';

  useEffect(() => {
    if (!canvasRef.current) return;
    const world = new PhysicsWorld(canvasRef.current, setStats);
    worldRef.current = world;
    return () => {
      world.dispose();
      worldRef.current = null;
    };
  }, []);

  useEffect(() => {
    worldRef.current?.reset(phase === 'simulate' ? machine : null, level);
    setReleased([]);
    setRunning(phase === 'simulate');
    setStats(EMPTY_STATS);
  }, [machine, phase, level]);

  useEffect(() => {
    if (worldRef.current) worldRef.current.running = running;
  }, [running, machine, phase, level]);

  useEffect(() => {
    if (worldRef.current) worldRef.current.speed = speed;
  }, [speed]);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        localStorage.setItem('ink-siege-draft', JSON.stringify({ version: 2, document, instruction, example }));
      } catch {
        /* Drawing still works if storage is full. */
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [document, instruction, example]);

  useEffect(() => {
    if (worldRef.current) worldRef.current.showColliders = showColliders;
  }, [showColliders]);

  useEffect(() => {
    if (worldRef.current) worldRef.current.showOriginalArt = showOriginalArt;
  }, [showOriginalArt]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (gemma.loaded && pending.current && gemma.state.status === 'ready') {
      pending.current = false;
      try {
        generationDocument.current = draftRef.current.document;
        gemma.generate(makePrompt(draftRef.current.strokes, draftRef.current.instruction), buildGeometry(draftRef.current.strokes));
      } catch (error) {
        notify((error as Error).message);
      }
    }
    if (gemma.state.status === 'error') pending.current = false;
  }, [gemma.loaded, gemma.state.status, gemma.generate, notify]);

  useEffect(() => {
    if (gemma.loaded && pendingAppearance.current && gemma.state.status === 'ready') {
      pendingAppearance.current = false;
      const request = appearanceRequest.current;
      if (request) {
        gemma.interpretAppearance(makeAppearancePrompt(request.document, request.selection, request.hint), request.document);
      }
    }
    if (gemma.state.status === 'error') pendingAppearance.current = false;
  }, [gemma.loaded, gemma.state.status, gemma.interpretAppearance]);

  const previewResult = useMemo(() => {
    if (!stylePreview) return null;
    try {
      const next = applyAppearance(stylePreview.base, stylePreview.items);
      return { document: next, scene: compileSketch(next) };
    } catch {
      return null;
    }
  }, [stylePreview]);

  const styledScene = useMemo(() => {
    if (!document.parts.some(p => p.appearance)) return null;
    try {
      return compileSketch(document);
    } catch {
      return null;
    }
  }, [document]);

  const editStrokes = (next: Stroke[]) => {
    setStylePreview(null);
    appearanceRequest.current = null;
    generationDocument.current = null;
    setStrokes(next);
    setSelection(s => s.filter(id => next.some(p => p.id === id)));
    setMachine(null);
  };

  const snapshot = () => {
    if (!gestureActive.current) {
      setUndo(history => [...history.slice(-29), document]);
      setRedo([]);
      gestureActive.current = true;
    }
  };

  const restoreDocument = (next: SketchDocument) => {
    setStylePreview(null);
    appearanceRequest.current = null;
    pendingAppearance.current = false;
    generationDocument.current = null;
    setDocument({ ...next, revision: document.revision + 1 });
    setSelection([]);
    setMachine(null);
  };

  const undoDrawing = () => {
    if (!undo.length || phase !== 'draw' || busy) return;
    setRedo(h => [...h, document]);
    restoreDocument(undo.at(-1)!);
    setUndo(h => h.slice(0, -1));
  };

  const redoDrawing = () => {
    if (!redo.length || phase !== 'draw' || busy) return;
    setUndo(h => [...h, document]);
    restoreDocument(redo.at(-1)!);
    setRedo(h => h.slice(0, -1));
  };

  const saveGroup = (part: Omit<PartSpec, 'strokeIds'>) => {
    try {
      const next = validateDocument(groupStrokes(document, selection, part));
      setUndo(h => [...h.slice(-29), document]);
      setRedo([]);
      setDocument(next);
      setMachine(null);
      notify('部件已保存，试运行时保留原始外观。');
    } catch (error) {
      notify((error as Error).message);
    }
  };

  const previewAppearance = (hint: string) => {
    try {
      const items = suggestAppearance(document, selection, hint);
      compileSketch(applyAppearance(document, items));
      setStylePreview({ base: document, items });
      setShowOriginalArt(false);
      setView('scene');
    } catch (error) {
      notify((error as Error).message);
    }
  };

  const interpretAppearance = (hint: string) => {
    if (!strokes.length) {
      notify('先画出造型，或载入方形与三角形示例。');
      return;
    }
    appearanceRequest.current = { document, selection, hint };
    pending.current = false;
    if (!gemma.loaded) {
      pendingAppearance.current = true;
      onOpenModel?.('appearance');
      return;
    }
    gemma.interpretAppearance(makeAppearancePrompt(document, selection, hint), document);
  };

  const commitAppearance = () => {
    if (!previewResult || !stylePreview) return;
    if (stylePreview.base.revision !== document.revision) {
      setStylePreview(null);
      notify('草图已改变，请重新生成造型预览。');
      return;
    }
    setUndo(h => [...h.slice(-29), document]);
    setRedo([]);
    setDocument({ ...previewResult.document, revision: document.revision + 1 });
    setStylePreview(null);
    setMachine(null);
    setShowOriginalArt(false);
    setSelection([]);
    notify('写实造型已应用，可以试运行或撤销。');
  };

  const loadAppearanceExample = () => {
    setUndo(h => [...h.slice(-29), document]);
    setRedo([]);
    restoreDocument(appearanceExample());
    setExample('');
    setTool('select');
    setInstruction('让两个轮子向右滚动，保留上方可分离载荷。');
    setShowOriginalArt(false);
  };

  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).matches('input,textarea,select')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        e.shiftKey ? redoDrawing() : undoDrawing();
      }
      if (e.code === 'Space' && phase === 'simulate') {
        e.preventDefault();
        setRunning(v => !v);
      }
      if (phase === 'draw' && !e.ctrlKey && !e.metaKey) {
        const next = ({ p: 'pen', o: 'wheel', j: 'joint', e: 'eraser', v: 'select' } as Record<string, Tool>)[
          e.key.toLowerCase()
        ];
        if (next) setTool(next);
      }
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [undoDrawing, redoDrawing, phase]);

  const selectExample = (id: string) => {
    if (busy) return;
    setUndo(h => [...h.slice(-29), document]);
    setRedo([]);
    restoreDocument(starterDocument(id));
    setExample(id);
    setInstruction(EXAMPLES.find(e => e.id === id)!.prompt);
    setPhase('draw');
    setRunning(false);
    setView('scene');
  };

  const generate = () => {
    if (!strokes.length) {
      notify('先在左侧画一个机关吧。');
      return;
    }
    if (!instruction.trim()) {
      notify('写一句话，告诉机关该怎么行动。');
      return;
    }
    try {
      validateMachine(buildGeometry(strokes));
    } catch (error) {
      notify((error as Error).message);
      return;
    }
    if (!gemma.loaded) {
      pending.current = true;
      onOpenModel?.('generate');
      return;
    }
    try {
      generationDocument.current = document;
      gemma.generate(makePrompt(strokes, instruction), buildGeometry(strokes));
    } catch (error) {
      notify((error as Error).message);
    }
  };

  const simulateGeometry = () => {
    try {
      begin(compileSketch(document), 'geometry');
    } catch (e) {
      notify((e as Error).message);
    }
  };

  const returnToDrawing = () => {
    setPhase('draw');
    setRunning(false);
    setView('scene');
  };

  const reset = () => {
    worldRef.current?.reset(machine, level);
    setReleased([]);
    setStats(EMPTY_STATS);
    setRunning(true);
    if (worldRef.current) worldRef.current.running = true;
  };

  const code = machine
    ? toMatterSource(machine)
    : '// 先画一个机关，然后选择「赋予生命」或「几何试运行」。\n// 生成的 Matter.js 物体、关节、驱动与发射器将在这里显示。';

  return (
    <main>
      <section className="intro">
        <div>
          <div className="eyebrow">
            <span />一个关于想象力的物理实验 <span className="eyebrow-line" />
          </div>
          <h1>
            画点离谱的。<span>让它动起来。</span>
            <svg viewBox="0 0 190 14" aria-hidden="true">
              <path d="M4 9 Q80 0 185 6 M20 13 Q100 5 172 10" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
          </h1>
          <p>
            几根木梁，两个轮子，再加一个异想天开的念头。<br className="mobile-break" />
            你的涂鸦，就是下一台攻城机器。
          </p>
        </div>
        <div className="intro-note">
          <span className="note-orbit">
            <Hexagon size={28} strokeWidth={1} />
            <Plus size={12} />
          </span>
          <p>
            手绘创造 <span>×</span> 本地 AI <span>×</span> 真实物理
          </p>
          <small>想象没有图纸，物理自有答案。</small>
        </div>
      </section>

      <section className="workspace" aria-label="机关工坊">
        <div className="workbench">
          <div className="workbench-bar">
            <div className="view-tabs">
              <button className={view === 'scene' ? 'active' : ''} onClick={() => setView('scene')}>
                <Pencil size={15} />
                {phase === 'draw' ? '创作画布' : '物理试验'}
              </button>
              <button className={view === 'code' ? 'active' : ''} onClick={() => setView('code')}>
                <Code2 size={15} />
                机关代码{machine && <span className="tiny-dot" />}
              </button>
            </div>
            <div className="bench-actions">
              <span className="autosave">
                <Check size={12} />
                草稿自动保存
              </span>
              <button
                className="icon-button"
                aria-label="全屏画布"
                title="全屏画布"
                onClick={() => {
                  if (window.document.fullscreenElement) void window.document.exitFullscreen();
                  else void stageRef.current?.requestFullscreen().catch(() => notify('当前浏览器不支持全屏。'));
                }}
              >
                <Maximize2 size={15} />
              </button>
            </div>
          </div>

          <div className="stage-wrap" ref={stageRef}>
            <div className="stage-grid" />
            <div className="stage-caption">
              <span className="crosshair">+</span>
              <span>
                {phase === 'draw' ? '你的创造区' : '试验进行中'}
                <small>
                  {phase === 'draw'
                    ? 'SKETCH SOMETHING IMPOSSIBLE'
                    : `${source === 'ai' ? 'GEMMA GENERATED' : 'GEOMETRY PREVIEW'} / MATTER.JS`}
                </small>
              </span>
            </div>
            <div className="target-caption">
              <span className="little-flag" />
              第 {LEVELS.findIndex(l => l.id === level) + 1} 号试验场
              <small>{LEVELS.find(l => l.id === level)?.name}</small>
            </div>
            <canvas
              ref={canvasRef}
              className={`physics-canvas ${phase === 'simulate' ? 'interactive' : ''}`}
              aria-label="Matter.js 物理攻城试验场"
              onPointerDown={e => {
                if (phase !== 'simulate') return;
                e.currentTarget.setPointerCapture(e.pointerId);
                worldRef.current?.pointerDown(eventPoint(e));
              }}
              onPointerMove={e => worldRef.current?.pointerMove(eventPoint(e))}
              onPointerUp={() => worldRef.current?.pointerUp()}
              onPointerCancel={() => worldRef.current?.pointerUp()}
              onLostPointerCapture={() => worldRef.current?.pointerUp()}
            />
            {phase === 'draw' && (
              <div
                className="drawing-layer"
                onPointerDownCapture={() => {
                  if (!busy && tool !== 'select') snapshot();
                }}
                onPointerUpCapture={() => {
                  gestureActive.current = false;
                }}
                onPointerCancel={() => {
                  gestureActive.current = false;
                }}
              >
                <Drawing
                  strokes={strokes}
                  onChange={editStrokes}
                  tool={tool}
                  material={material}
                  disabled={busy || !!stylePreview}
                  selection={selection}
                  onSelect={setSelection}
                  hideArtwork={!!(previewResult?.scene || styledScene) && !showOriginalArt}
                />
              </div>
            )}
            {phase === 'draw' && (
              <>
                <div className="drawing-boundary" />
                <div className="canvas-annotation">
                  <svg viewBox="0 0 120 60">
                    <path d="M108 10Q48 8 20 48m-1-14 0 17 18-3" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  </svg>
                  <span>
                    不必画得漂亮<br />
                    有想法就行。
                  </span>
                </div>
              </>
            )}
            {phase === 'draw' && (
              <div className="tools" role="toolbar" aria-label="绘图工具">
                {(
                  [
                    { id: 'pen', icon: Pencil, label: '自由画笔 · P' },
                    { id: 'wheel', icon: Circle, label: '轮子 · O' },
                    { id: 'joint', icon: Plus, label: '关节 · J' },
                    { id: 'eraser', icon: Eraser, label: '橡皮擦 · E' },
                    { id: 'select', icon: MousePointer2, label: '圈选部件 · V' },
                  ] as const
                ).map(({ id, icon: Icon, label }) => (
                  <button
                    disabled={busy}
                    className={tool === id ? 'selected' : ''}
                    key={id}
                    aria-label={label}
                    title={label}
                    onClick={() => setTool(id)}
                  >
                    <Icon size={20} />
                  </button>
                ))}
                <i />
                <button
                  aria-label="撤销"
                  title="撤销 · Ctrl Z"
                  disabled={!undo.length || busy}
                  onClick={undoDrawing}
                >
                  <Undo2 size={19} />
                </button>
                <button
                  aria-label="重做"
                  title="重做 · Ctrl Shift Z"
                  disabled={!redo.length || busy}
                  onClick={redoDrawing}
                >
                  <Redo2 size={19} />
                </button>
                <i />
                <button
                  aria-label="清空画布"
                  title="清空画布"
                  disabled={!strokes.length || busy}
                  onClick={() => {
                    setUndo(h => [...h.slice(-29), document]);
                    setRedo([]);
                    editStrokes([]);
                  }}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            )}
            {phase === 'draw' && (
              <div className="material-picker" aria-label="画笔材质">
                {(['wood', 'metal', 'stone'] as const).map(m => (
                  <button
                    key={m}
                    className={material === m ? 'active' : ''}
                    onClick={() => setMaterial(m)}
                    disabled={busy}
                  >
                    <i style={{ background: MATERIAL_COLORS[m] }} />
                    {({ wood: '木材', metal: '金属', stone: '石材' })[m]}
                  </button>
                ))}
              </div>
            )}
            {phase === 'draw' && !showOriginalArt && (previewResult?.scene || styledScene) && (
              <StyledArt scene={(previewResult?.scene ?? styledScene)!} />
            )}
            <div className="ground-label">
              <span>0</span>
              <span>100</span>
              <span>200</span>
              <span>300</span>
              <span>400</span>
              <span>500</span>
              <small>创 意 不 受 重 力 限 制，机 关 会。</small>
            </div>
            {phase === 'simulate' && (
              <div className="simulation-controls">
                <button aria-label={running ? '暂停' : '继续'} onClick={() => setRunning(v => !v)}>
                  {running ? <Pause size={17} /> : <Play size={17} />}
                </button>
                <button aria-label="重置试验" onClick={reset}>
                  <RotateCcw size={17} />
                </button>
                <span />
                <button className="speed-button" onClick={() => setSpeed(v => (v === 1 ? 0.5 : v === 0.5 ? 2 : 1))}>
                  <Gauge size={16} />
                  {speed}×
                </button>
                {!!machine?.actuators.some(a => a.kind === 'legacyEmitter') && (
                  <button onClick={() => worldRef.current?.fire()}>
                    <Zap size={16} />发射
                  </button>
                )}
                <span />
                <button onClick={returnToDrawing}>
                  <Pencil size={15} />继续修改
                </button>
              </div>
            )}
            {stats.settled && phase === 'simulate' && (
              <div className="victory-banner">
                <Sparkles size={17} />城墙已突破！再造个更离谱的？
                <button aria-label="关闭成功提示" onClick={() => setStats(s => ({ ...s, settled: false }))}>
                  <X size={13} />
                </button>
              </div>
            )}
            {view === 'code' && (
              <div className="code-view">
                <div>
                  <span>
                    <span className="status-dot" />machine.mjs
                  </span>
                  <div>
                    <button
                      disabled={!machine}
                      onClick={() => {
                        navigator.clipboard
                          .writeText(code)
                          .then(() => {
                            setCopied(true);
                            setTimeout(() => setCopied(false), 2000);
                          })
                          .catch(() => notify('剪贴板不可用，请下载代码。'));
                      }}
                    >
                      {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? '已复制' : '复制'}
                    </button>
                    <button disabled={!machine} onClick={() => download('machine.mjs', code, 'text/javascript')}>
                      <ArrowDownToLine size={14} />下载
                    </button>
                  </div>
                </div>
                <pre>
                  <code>{code}</code>
                </pre>
                <footer>结构校验 → 物体与约束编译 → 固定时间步物理模拟</footer>
              </div>
            )}
          </div>
          <div className="canvas-footer">
            <span>
              <MousePointer2 size={13} />
              {phase === 'draw' ? '在左侧自由绘制 · 轮子工具从圆心拖出半径' : '拖动物体测试结构 · 空格暂停 / 继续'}
            </span>
            <span className="coordinate-info">
              {phase === 'draw' ? `${strokes.length} 笔画` : `${stats.elapsed.toFixed(1)} s`}
              <i />
              重力 1.0 g<Shield size={12} />
            </span>
          </div>
        </div>

        <aside className="inspector">
          <div className="inspector-title">
            <span>让想法落地</span>
            <Settings2 size={17} />
          </div>
          <div className="inspector-step">
            <span className="step-number">01</span>
            <div>
              <h2>给机关一个任务</h2>
              <p>描述你想让它如何行动。</p>
            </div>
          </div>
          <label className="prompt-box">
            <textarea
              aria-label="机关行动描述"
              maxLength={1000}
              value={instruction}
              disabled={busy}
              onChange={e => setInstruction(e.target.value)}
              placeholder="例如：让轮子向右滚动，长臂把石头抛向城堡…"
            />
            <span>
              <Sparkles size={12} />一句话，把想象交给 Gemma<small>{instruction.length}/1000</small>
            </span>
          </label>
          <div className="inspector-step second">
            <span className="step-number">02</span>
            <div>
              <h2>选择你的试验场</h2>
              <p>每一座城堡，都在等一个好点子。</p>
            </div>
          </div>
          <label className="level-select">
            <span className="level-icon">
              <Shield size={21} />
            </span>
            <select aria-label="选择试验场" value={level} disabled={busy} onChange={e => setLevel(e.target.value as Level)}>
              {LEVELS.map(l => (
                <option key={l.id} value={l.id}>
                  {l.name} · {l.note}
                </option>
              ))}
            </select>
            <ChevronDown size={15} />
          </label>
          <div className="inspector-divider" />
          {phase === 'draw' && (
            <AppearancePanel
              disabled={busy}
              preview={stylePreview?.items ?? null}
              onPreview={previewAppearance}
              onGemma={interpretAppearance}
              onDemo={loadAppearanceExample}
              onChange={items => setStylePreview(p => (p ? { ...p, items } : p))}
              onApply={commitAppearance}
              onCancel={() => {
                setStylePreview(null);
                setShowOriginalArt(false);
              }}
              showOriginal={showOriginalArt}
              onCompare={setShowOriginalArt}
            />
          )}
          {((phase === 'draw' && styledScene && !stylePreview) || (phase === 'simulate' && !!machine?.skins?.length)) && (
            <label className="compare-art">
              <input type="checkbox" checked={showOriginalArt} onChange={e => setShowOriginalArt(e.target.checked)} />
              显示原始草图
            </label>
          )}
          {phase === 'simulate' && (
            <p className="report-travel" aria-label="主体水平位移">
              水平位移 {stats.displacement.toFixed(0)} px
            </p>
          )}
          {phase === 'draw' && (
            <button
              className="geometry-button"
              disabled={busy}
              onClick={() => {
                setUndo(h => [...h.slice(-29), document]);
                setRedo([]);
                restoreDocument(separationExample());
                setExample('');
                setTool('select');
                notify('示例已载入：试运行后可释放原图中的手绘载荷。');
              }}
            >
              体验载荷分离
            </button>
          )}
          {phase === 'simulate' && machine ? (
            <div className="machine-report">
              <div className="report-head">
                <span className="status-dot" />
                {source === 'ai' ? 'GEMMA 生成' : '几何试运行'}
                {generationSeconds > 0 && <small>{generationSeconds.toFixed(1)}s</small>}
              </div>
              <h3>{machine.name}</h3>
              <p>{machine.description}</p>
              <div className="machine-numbers">
                <span>
                  <b>{machine.bodies.length}</b>零件
                </span>
                <span>
                  <b>{machine.joints.length}</b>关节
                </span>
                <span>
                  <b>{machine.actuators.filter(a => a.kind === 'legacyMotor').length}</b>驱动
                </span>
              </div>
              <div className="damage-label">
                <span>城墙破坏度</span>
                <b>{stats.damage}%</b>
              </div>
              <div className="damage-track">
                <i style={{ width: `${stats.damage}%` }} />
              </div>
              <small className="report-hits">{stats.hits} 次有效碰撞 · 按实际城砖位移计分</small>
            </div>
          ) : (
            <div className="how-it-works">
              <span className="how-icon">
                <Cpu size={22} strokeWidth={1.3} />
              </span>
              <div>
                <b>你的设备，就是造物引擎</b>
                <p>
                  Gemma 模型理解笔画结构，<br />
                  Matter.js 负责让想象遵守物理。
                </p>
              </div>
            </div>
          )}
          {phase === 'draw' ? (
            <PartsPanel
              document={document}
              selection={selection}
              disabled={busy || !!stylePreview}
              onSelect={setSelection}
              onGroup={saveGroup}
              onRemove={id => {
                setUndo(h => [...h.slice(-29), document]);
                setRedo([]);
                restoreDocument({ ...document, parts: pruneParts(document.parts.filter(p => p.id !== id), strokes) });
              }}
            />
          ) : (
            <section className="scene-parts" aria-label="场景部件">
              <label>
                <input type="checkbox" checked={showColliders} onChange={e => setShowColliders(e.target.checked)} />
                显示碰撞结构
              </label>
              {machine?.joints
                .filter(j => j.releasable)
                .map(j => (
                  <button
                    key={j.id}
                    disabled={released.includes(j.id)}
                    onClick={() => {
                      if (worldRef.current?.detach(j.id)) setReleased(ids => [...ids, j.id]);
                    }}
                  >
                    {released.includes(j.id) ? '已释放' : '释放'}{' '}
                    {machine.entities.find(e => e.bodyIds.includes(j.bodyB ?? j.bodyA))?.name ?? '载荷'}
                  </button>
                ))}
            </section>
          )}
          {gemma.state.status === 'generating' ? (
            <>
              <button className="generate-button" disabled>
                <LoaderCircle className="spin" size={18} />
                正在构建机关…
              </button>
              <button className="geometry-button" onClick={gemma.cancel}>
                取消生成
              </button>
              <details className="generation-log">
                <summary>查看模型实时输出 · {gemma.output.length} 字符</summary>
                <pre>{gemma.output || '等待首个 token…'}</pre>
              </details>
            </>
          ) : (
            <>
              <button className="generate-button" disabled={busy || !strokes.length || !!stylePreview} onClick={generate}>
                <Sparkles size={19} />赋予生命<ArrowRight size={18} />
              </button>
              <button className="geometry-button" disabled={busy || !strokes.length || !!stylePreview} onClick={simulateGeometry}>
                <Play size={13} />几何试运行<span>无需加载模型</span>
              </button>
            </>
          )}
          {gemma.state.status === 'error' && (
            <p className="inline-error" role="alert">
              {gemma.state.message}
            </p>
          )}
          <p className="privacy-note">
            <Shield size={11} />模型与创作均留在本机
          </p>
        </aside>
      </section>

      <section className="inspiration">
        <div className="section-heading">
          <div>
            <span className="small-cross">✳</span>
            <h2>灵感，从这里开始</h2>
            <span className="section-subtitle">借一个点子，画出自己的版本。</span>
          </div>
          <button
            onClick={() => {
              if (phase === 'simulate') returnToDrawing();
              setUndo(h => [...h, document]);
              setRedo([]);
              setStrokes([]);
              setInstruction('');
              setExample('');
              setMachine(null);
            }}
            disabled={busy}
          >
            <Plus size={14} />自由创作
          </button>
        </div>
        <div className="example-grid">
          {EXAMPLES.map((e, i) => (
            <button
              disabled={busy}
              className={`example-card ${example === e.id ? 'active' : ''}`}
              key={e.id}
              onClick={() => selectExample(e.id)}
            >
              <span className="example-preview">
                <svg viewBox="120 245 400 300" aria-hidden="true">
                  <StrokeArt strokes={exampleSketch(e.id)} thin />
                </svg>
                <small>0{i + 1}</small>
              </span>
              <span className="example-text">
                <b>{e.name}</b>
                <span>{e.subtitle}</span>
              </span>
              <span className="example-arrow">
                <ArrowUpRight size={19} />
              </span>
            </button>
          ))}
        </div>
      </section>

      <footer className="page-footer">
        <span>
          <span className="status-dot" />想象力驱动，物理学兜底。
        </span>
        <div>
          <button disabled={busy} onClick={() => importRef.current?.click()}>
            <Upload size={12} />导入机关
          </button>
          <button
            disabled={!machine}
            onClick={() => machine && download('ink-siege-machine.json', JSON.stringify(machine, null, 2))}
          >
            <ArrowDownToLine size={12} />导出机关
          </button>
          <span className="footer-engine">GEMMA + WEBGPU + MATTER.JS</span>
        </div>
      </footer>

      <input
        ref={importRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={async e => {
          const input = e.currentTarget;
          const f = input.files?.[0];
          if (!f || busy) return;
          try {
            if (f.size > 16000000) throw new Error('机关文件不得超过 16 MB');
            const spec = importScene(JSON.parse(await f.text()));
            setUndo(h => [...h.slice(-29), document]);
            setRedo([]);
            restoreDocument(spec.document);
            setExample('');
            begin(spec, 'geometry');
            notify('机关已导入。');
          } catch (error) {
            notify(`导入失败：${(error as Error).message}`);
          }
          input.value = '';
        }}
      />
      {toast && (
        <div className="toast" role="status">
          <Check size={15} />
          {toast}
          <button aria-label="关闭通知" onClick={() => setToast('')}>
            <X size={14} />
          </button>
        </div>
      )}
    </main>
  );
}
