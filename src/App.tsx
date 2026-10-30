import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  Coins,
  ShieldAlert,
  Sparkles,
  Users,
  WandSparkles,
  X,
} from 'lucide-react';
import { InkSiegeGame } from './games/ink-siege/InkSiegeGame';
import { CraftSpireGame } from './games/craft-spire/CraftSpireGame';
import { CyberPawnGame } from './games/cyber-pawn/CyberPawnGame';
import { DoppelgangerBooth } from './games/doppelganger/DoppelgangerBooth';
import { UndercoverTable } from './games/undercover/UndercoverTable';
import { ModelModal } from './components/ModelModal';
import { ModelInspectorDrawer } from './components/ModelInspectorDrawer';
import { useSharedGemma, formatModelDisplayName } from './core/llm/modelBridge';
import { loadLastSelectedModel, saveLastSelectedModel } from './core/llm/modelStorage';

export type GameMode = 'siege' | 'craft' | 'pawn' | 'doppelganger' | 'undercover';

export interface GameInfo {
  id: GameMode;
  num: string;
  name: string;
  enName: string;
  tag: string;
  icon: typeof WandSparkles;
  description: string;
  guideTitle: string;
  guideSubtitle: string;
  guideSteps: { title: string; desc: string }[];
  guideTip: string;
  actionButtonText: string;
}

export const GAMES: GameInfo[] = [
  {
    id: 'siege',
    num: '01',
    name: '神笔机关师',
    enName: 'INK / SIEGE',
    tag: '实验工坊 01',
    icon: WandSparkles,
    description: '手绘物理攻城工坊',
    guideTitle: '好机关，从一个怪点子开始。',
    guideSubtitle: 'A FIELD GUIDE TO IMPOSSIBLE MACHINES',
    guideSteps: [
      { title: '画一个结构', desc: '用画笔画木梁与框架；轮子工具从圆心向外拖动。切换木材、金属、石材，点击关节工具标注连接处。' },
      { title: '写一句行动描述', desc: '告诉 Gemma 哪些轮子旋转、哪些杆连接、石弹向哪里发射。点击「赋予生命」，首次使用加载本地模型。' },
      { title: '看它接受物理的检验', desc: '拖动零件，按空格暂停，切换慢动作，随时回去改图。破坏度根据城砖的真实位移和倾斜计算。' },
    ],
    guideTip: '想先体验？选一个示例，再点「几何试运行」。它只按笔画构建轮子与关节，不会添加 AI 推理或发射器。',
    actionButtonText: '开始攻城实验',
  },
  {
    id: 'craft',
    num: '02',
    name: '万物合成与尖塔',
    enName: 'CRAFT / SPIRE',
    tag: '实验工坊 02',
    icon: Sparkles,
    description: '万物熔炉与爬塔肉鸽卡牌',
    guideTitle: '炼万物为卡牌，向尖塔 Boss 出牌。',
    guideSubtitle: 'INFINITE FORGE & SPIRE ROGUELIKE',
    guideSteps: [
      { title: '选择或输入两个词条', desc: '在词条池中自由挑选或键盘输入任意两个天马行空的概念，放入左右两处锻造槽。' },
      { title: '熔炉炼成神卡', desc: '本地 Gemma 模型实时理解概念并合成具有攻防数值、特色效果与爆笑风味的合法战斗卡牌。' },
      { title: '加入卡组挑战尖塔', desc: '携带自创神卡迎战 3 阶段职场与赛博 Boss，利用护盾、灼烧与流派组合通关。' },
    ],
    guideTip: '离线模式内置了 50+ 种爆笑特调配方与程序生成算法；连接本地模型即可解锁无限自由生成！',
    actionButtonText: '开始炼卡与对战',
  },
  {
    id: 'pawn',
    num: '03',
    name: '赛博当铺砍价',
    enName: 'CYBER / PAWN',
    tag: '实验工坊 03',
    icon: Coins,
    description: '检视宝物破绽与心理博弈',
    guideTitle: '用放大镜寻破绽，将底价砍至一折。',
    guideSubtitle: 'INSPECTION & BARGAIN SIMULATION',
    guideSteps: [
      { title: '交互检视宝物破绽', desc: '戴上放大镜在顾客典当的古董上点击探查可疑线索，如现代零件、热熔胶或搞笑伪印。' },
      { title: '当面质询与击溃心理', desc: '点击「当面质问」戳穿作伪铁证，使顾客冷汗直流、心虚度飙升至 95%，底价瞬间腰斩！' },
      { title: '极限出价与倒卖经营', desc: '在顾客耐心归零前以超低折扣成交，每日结算当铺营收，积累资金成为鉴宝大师。' },
    ],
    guideTip: '切勿盲目大幅砍价，无证据乱砍会激怒顾客摔门走人；唯有铁证才能让其认怂降价。',
    actionButtonText: '进入赛博当铺',
  },
  {
    id: 'doppelganger',
    num: '04',
    name: '伪人公寓安检',
    enName: 'DOPPELGÄNGER',
    tag: '实验工坊 04',
    icon: ShieldAlert,
    description: '门禁安检与逻辑陷阱测伪',
    guideTitle: '核对住户档案，识别伪人破绽。',
    guideSubtitle: 'DOPPELGÄNGER SECURITY INSPECTION',
    guideSteps: [
      { title: '查验进楼人员身份', desc: '比对《大楼住户登记档案》，检查真实照片、门牌、职业与秘密生活习惯。' },
      { title: '布置逻辑陷阱盘问', desc: '利用 5 句对讲机电量进行针对性质询，借由故意给出的错误细节诱导伪人顺从暴露。' },
      { title: '放行或拉响紧急隔离', desc: '遇到疑点果断按下【紧急隔离】捕获伪人，确认身份无误再【准许进入】。' },
    ],
    guideTip: '伪人缺乏真实人类记忆与对门邻里的生活细节，顺水推舟设下逻辑圈套是辨别真伪的最佳利器。',
    actionButtonText: '进入安检室',
  },
  {
    id: 'undercover',
    num: '05',
    name: '单机谁是卧底',
    enName: 'AI UNDERCOVER',
    tag: '实验工坊 05',
    icon: Users,
    description: '5人单机秒开与多AI心理推断',
    guideTitle: '暗中传递信号，票选出潜藏卧底。',
    guideSubtitle: '5-PLAYER AI SOCIAL DEDUCTION',
    guideSteps: [
      { title: '秘密查看发词卡牌', desc: '翻开发牌卡查看自己的秘密词（平民词与卧底词极其相近但有微妙差异）。' },
      { title: '轮流发言与怀疑度分析', desc: '玩家自由打字发言，4 位不同性格 AI（学霸、中二、老王、萌萌）轮流发言并分析全场可疑度。' },
      { title: '指控投票与淘汰出局', desc: '每轮结束后投票放逐最可疑角色，平民找出所有卧底获胜，卧底存活到最后获胜。' },
    ],
    guideTip: '描述词语时既不能太明显暴露身份让卧底察觉，又不能太模糊被平民同伴误认为卧底。',
    actionButtonText: '加入卧底对局',
  },
];

export function App() {
  const [activeGame, setActiveGame] = useState<GameMode>(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash.toLowerCase();
      if (hash.includes('craft')) return 'craft';
      if (hash.includes('pawn')) return 'pawn';
      if (hash.includes('undercover')) return 'undercover';
      if (hash.includes('doppelganger') || hash.includes('deduction')) return 'doppelganger';
    }
    return 'siege';
  });

  const [gameMenuOpen, setGameMenuOpen] = useState(false);
  const brandRef = useRef<HTMLDivElement>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpTab, setHelpTab] = useState<GameMode>(activeGame);
  const [modelOpen, setModelOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<'generate' | 'appearance' | boolean | undefined>(undefined);
  const [modelInfo, setModelInfo] = useState<{ name: string; size: number; available: boolean } | null>(null);
  const [file, setFile] = useState<File>();

  const gemma = useSharedGemma();
  const busy = gemma.state.status === 'loading' || gemma.state.status === 'generating';

  const currentGame = useMemo(() => GAMES.find(g => g.id === activeGame) ?? GAMES[0], [activeGame]);
  const CurrentIcon = currentGame.icon;

  const modelDisplayName = useMemo(() => {
    return formatModelDisplayName(file?.name || modelInfo?.name);
  }, [file, modelInfo]);

  useEffect(() => {
    setHelpTab(activeGame);
  }, [activeGame]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.document.title = `${currentGame.name} · ${currentGame.enName} | 实验工坊`;
    }
  }, [currentGame]);

  useEffect(() => {
    // 1. 尝试从浏览器 IndexedDB 恢复用户上次选择的模型文件（跨刷新自动保持）
    loadLastSelectedModel().then(savedFile => {
      if (savedFile) {
        setFile(savedFile);
      }
    });

    // 2. 本地开发环境同时获取服务端配置的模型（仅在 localhost / 127.0.0.1 发送，线上静态部署静默跳过，避免 404）
    const isLocalDev = typeof window !== 'undefined' && 
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || window.location.hostname === '[::1]');

    if (isLocalDev) {
      fetch('/api/model/info')
        .then(r => r.json())
        .then(setModelInfo)
        .catch(() => setModelInfo({ available: false, name: '未配置模型', size: 0 }));
    } else {
      setModelInfo({ available: false, name: '未配置模型', size: 0 });
    }
  }, []);

  useEffect(() => {
    const handleOpen = () => setModelOpen(true);
    window.addEventListener('open-model-modal', handleOpen);
    return () => window.removeEventListener('open-model-modal', handleOpen);
  }, []);

  useEffect(() => {
    const handleHash = () => {
      if (typeof window === 'undefined') return;
      const hash = window.location.hash.toLowerCase();
      if (hash.includes('craft')) setActiveGame('craft');
      else if (hash.includes('pawn')) setActiveGame('pawn');
      else if (hash.includes('undercover')) setActiveGame('undercover');
      else if (hash.includes('doppelganger') || hash.includes('deduction')) setActiveGame('doppelganger');
      else setActiveGame('siege');
    };
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  useEffect(() => {
    if (!gameMenuOpen) return;
    const handleClickOutside = (e: MouseEvent | PointerEvent) => {
      if (brandRef.current && !brandRef.current.contains(e.target as Node)) {
        setGameMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleClickOutside);
    return () => window.removeEventListener('pointerdown', handleClickOutside);
  }, [gameMenuOpen]);

  const switchGame = (game: GameMode) => {
    setActiveGame(game);
    setGameMenuOpen(false);
    if (typeof window !== 'undefined') {
      window.location.hash = game === 'siege' ? '' : game;
    }
  };

  const statusLabel =
    gemma.state.status === 'loading'
      ? '加载中'
      : gemma.state.status === 'generating'
      ? '推理中'
      : gemma.loaded
      ? '模型就绪'
      : '连接本地模型';

  return (
    <div
      className="app-shell"
      data-scene={activeGame === 'undercover' || activeGame === 'doppelganger' ? activeGame : undefined}
    >
      <header className="topbar">
        <div className="brand-container" ref={brandRef}>
          <button
            className="brand"
            onClick={() => setGameMenuOpen(v => !v)}
            aria-label={`当前游戏：${currentGame.name}，点击切换游戏`}
            title="点击切换游戏模式"
          >
            <span className="brand-mark">
              <CurrentIcon size={22} />
            </span>
            <span>
              {currentGame.name}
              <small>{currentGame.enName}</small>
            </span>
            <span className="alpha-tag game-switch-tag">
              {currentGame.tag}
              <ChevronDown size={11} className={`switch-caret ${gameMenuOpen ? 'open' : ''}`} />
            </span>
          </button>

          {gameMenuOpen && (
            <div className="brand-dropdown-menu" role="menu" aria-label="切换实验工坊">
              <div className="brand-dropdown-header">
                <span>切换实验工坊 (01 - 05)</span>
              </div>
              {GAMES.map(g => {
                const Icon = g.icon;
                return (
                  <button
                    key={g.id}
                    role="menuitem"
                    className={`brand-dropdown-item ${activeGame === g.id ? 'active' : ''}`}
                    onClick={() => switchGame(g.id)}
                  >
                    <span className="dropdown-item-icon">
                      <Icon size={16} />
                    </span>
                    <span className="dropdown-item-info">
                      <b>
                        {g.num} {g.name}
                      </b>
                      <small>
                        {g.enName} · {g.description}
                      </small>
                    </span>
                    {activeGame === g.id && <span className="dropdown-item-active-dot" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <nav>
          <button className="nav-link" onClick={() => setHelpOpen(true)}>
            <BookOpen size={15} />玩法手册<ArrowUpRight size={13} />
          </button>
          <span className="nav-divider" />
          <button
            className={`inspector-pill ${gemma.state.status === 'generating' ? 'generating' : ''} ${inspectorOpen ? 'active' : ''}`}
            onClick={() => setInspectorOpen(v => !v)}
            title="查看大模型输入输出 · 实时观测探针"
            aria-label="切换大模型观测探针抽屉"
          >
            <Activity size={14} className={gemma.state.status === 'generating' ? 'pulse-icon' : ''} />
            <span>观测探针</span>
            {gemma.logs.length > 0 && (
              <span className="inspector-pill-badge">
                {gemma.logs[0].status === 'streaming'
                  ? '推演中'
                  : gemma.logs[0].seconds !== undefined
                  ? `${gemma.logs[0].seconds.toFixed(1)}s`
                  : gemma.logs.length}
              </span>
            )}
          </button>
          <span className="nav-divider" />
          <button
            className={`model-pill ${gemma.loaded ? 'online' : ''}`}
            onClick={() => {
              setPendingAction(undefined);
              setModelOpen(true);
            }}
          >
            <span className={`status-dot ${busy ? 'pulse' : ''}`} />
            <span>{modelDisplayName}</span>
            <span className="pill-divider" />
            {statusLabel}
            <ChevronDown size={13} />
          </button>
        </nav>
      </header>

      <nav className="main-game-switcher" role="tablist" aria-label="游戏模式选择">
        <button
          role="tab"
          aria-selected={activeGame === 'siege'}
          className={`game-nav-tab ${activeGame === 'siege' ? 'active' : ''}`}
          onClick={() => switchGame('siege')}
        >
          <WandSparkles size={16} /> 01 神笔机关师 (INK / SIEGE)
        </button>
        <button
          role="tab"
          aria-selected={activeGame === 'craft'}
          className={`game-nav-tab ${activeGame === 'craft' ? 'active' : ''}`}
          onClick={() => switchGame('craft')}
        >
          <Sparkles size={16} /> 02 万物合成与尖塔 (Craft & Spire)
        </button>
        <button
          role="tab"
          aria-selected={activeGame === 'pawn'}
          className={`game-nav-tab ${activeGame === 'pawn' ? 'active' : ''}`}
          onClick={() => switchGame('pawn')}
        >
          <Coins size={16} /> 03 赛博当铺砍价 (Cyber Pawn)
        </button>
        <button
          role="tab"
          aria-selected={activeGame === 'doppelganger'}
          className={`game-nav-tab ${activeGame === 'doppelganger' ? 'active' : ''}`}
          onClick={() => switchGame('doppelganger')}
        >
          <ShieldAlert size={16} /> 04 伪人公寓安检 (Doppelgänger)
        </button>
        <button
          role="tab"
          aria-selected={activeGame === 'undercover'}
          className={`game-nav-tab ${activeGame === 'undercover' ? 'active' : ''}`}
          onClick={() => switchGame('undercover')}
        >
          <Users size={16} /> 05 单机谁是卧底 (Undercover)
        </button>
      </nav>

      {activeGame === 'siege' && (
        <InkSiegeGame
          onOpenModel={action => {
            setPendingAction(action);
            setModelOpen(true);
          }}
        />
      )}
      {activeGame === 'craft' && (
        <main className="extended-game-main">
          <CraftSpireGame />
        </main>
      )}
      {activeGame === 'pawn' && (
        <main className="extended-game-main">
          <CyberPawnGame />
        </main>
      )}
      {activeGame === 'doppelganger' && (
        <main className="extended-game-main">
          <DoppelgangerBooth
            hasModel={Boolean(file || modelInfo?.available)}
            onOpenModel={() => setModelOpen(true)}
          />
        </main>
      )}
      {activeGame === 'undercover' && (
        <main className="extended-game-main">
          <UndercoverTable
            hasModel={Boolean(file || modelInfo?.available)}
            onOpenModel={() => setModelOpen(true)}
          />
        </main>
      )}

      <ModelModal
        open={modelOpen}
        onClose={() => {
          setModelOpen(false);
          setPendingAction(undefined);
        }}
        loaded={gemma.loaded}
        state={gemma.state}
        gpu={gemma.gpu}
        onLoad={f => gemma.load(f)}
        onUnload={() => gemma.unload()}
        modelInfo={modelInfo}
        file={file}
        onSelectFile={async f => {
          setFile(f);
          await saveLastSelectedModel(f);
        }}
        pendingAction={pendingAction}
        activeGameName={currentGame.name}
      />

      <ModelInspectorDrawer
        isOpen={inspectorOpen}
        onClose={() => setInspectorOpen(false)}
        logs={gemma.logs}
        onClearLogs={gemma.clearLogs}
        gpu={gemma.gpu}
        loaded={gemma.loaded}
      />

      {helpOpen && (
        <div className="modal-backdrop" onClick={() => setHelpOpen(false)}>
          <section
            className="modal help-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="help-title"
            onClick={e => e.stopPropagation()}
          >
            <button className="modal-close" aria-label="关闭玩法手册" onClick={() => setHelpOpen(false)}>
              <X size={19} />
            </button>
            <span className="modal-emblem">
              <BookOpen size={27} />
            </span>
            <div className="help-game-tabs" role="tablist" aria-label="玩法手册游戏选择">
              {GAMES.map(g => {
                const Icon = g.icon;
                return (
                  <button
                    key={g.id}
                    role="tab"
                    aria-selected={helpTab === g.id}
                    className={`help-tab ${helpTab === g.id ? 'active' : ''}`}
                    onClick={() => setHelpTab(g.id)}
                  >
                    <Icon size={13} /> {g.name}
                  </button>
                );
              })}
            </div>
            {(() => {
              const hg = GAMES.find(g => g.id === helpTab) ?? currentGame;
              return (
                <>
                  <div className="eyebrow">{hg.guideSubtitle}</div>
                  <h2 id="help-title">{hg.guideTitle}</h2>
                  <ol>
                    {hg.guideSteps.map((step, idx) => (
                      <li key={idx}>
                        <b>{step.title}</b>
                        <p>{step.desc}</p>
                      </li>
                    ))}
                  </ol>
                  <div className="help-tip">
                    <Sparkles size={18} />
                    <p>{hg.guideTip}</p>
                  </div>
                  {hg.id === 'siege' && (
                    <p className="help-keys">
                      <kbd>P</kbd>画笔<kbd>O</kbd>轮子<kbd>J</kbd>关节<kbd>E</kbd>橡皮擦<kbd>Ctrl Z</kbd>撤销
                    </p>
                  )}
                  <button
                    className="generate-button"
                    onClick={() => {
                      if (activeGame !== hg.id) switchGame(hg.id);
                      setHelpOpen(false);
                    }}
                  >
                    {hg.actionButtonText}
                    <ArrowRight size={17} />
                  </button>
                </>
              );
            })()}
          </section>
        </div>
      )}
    </div>
  );
}
