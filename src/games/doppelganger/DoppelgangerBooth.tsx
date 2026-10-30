import { useState, useEffect } from 'react';
import { BookOpen, ArrowRight, ShieldAlert, HeartPulse, Sparkles, LoaderCircle, Settings, Zap, Brain, X } from 'lucide-react';
import type { InspectorState } from './types';
import { formatKnownDimensions } from './types';
import {
  initInspector,
  resolveInspectorDecision,
  nextInspectorVisitor,
  SUGGESTED_TRAPS,
  type TrapOption,
} from './registry';
import { useSharedGemma, extractThinkingAndSpeech } from '../../core/llm/modelBridge';
import { loadLastSelectedModel } from '../../core/llm/modelStorage';
import '../social-deduction/social-deduction.css';
import '../social-deduction/immersive-scenes.css';

export interface DoppelgangerBoothProps {
  hasModel?: boolean;
  onOpenModel?: () => void;
}

export function DoppelgangerBooth({ hasModel = false, onOpenModel }: DoppelgangerBoothProps) {
  const [internalHasModel, setInternalHasModel] = useState(hasModel);
  const [state, setState] = useState<InspectorState>(initInspector);
  const [customQuestion, setCustomQuestion] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [enableAiThinking, setEnableAiThinking] = useState(false);
  const [streamedThinking, setStreamedThinking] = useState('');
  const [activeThinkingModal, setActiveThinkingModal] = useState<{
    title: string;
    subtitle: string;
    content: string;
  } | null>(null);

  useEffect(() => {
    setInternalHasModel(hasModel);
  }, [hasModel]);

  useEffect(() => {
    if (!internalHasModel) {
      loadLastSelectedModel().then(saved => {
        if (saved) setInternalHasModel(true);
      });
    }
  }, [internalHasModel]);

  const { loaded, state: gemmaState, load, chat } = useSharedGemma();
  const visitor = state.currentVisitor;
  const currentRecord = state.records.find(r => r.room === visitor.roomClaimed);

  // 1. 严格模型门禁：未加载本地 Gemma 模型直接阻断，引导一键加载或打开配置
  if (!loaded) {
    return (
      <div className="undercover-board immersive-scene scene-doppelganger scene-gate">
        <div className="undercover-top-status">
          <div>
            <h3>门禁安检室 · 《伪人公寓安检员》</h3>
            <small>由本地 Gemma 模型实时心理战与动态拟态驱动 · 拒绝预设剧本与离线假数据</small>
          </div>
        </div>

        <div className="model-required-gate">
          <div className="gate-card">
            <span className="gate-icon">👁️</span>
            <h3>需要本地 Gemma 模型驱动</h3>
            <p>
              本游戏完全由你本地的 <b>LiteRT-LM Gemma (WebGPU)</b> 实时驱动门外访客的
              <b>伪人潜入拟态、性格言行心理战、负面生理状态以及对讲机应答</b>，拒绝任何预设剧本与离线假数据。
            </p>

            {internalHasModel ? (
              <>
                <p className="gate-sub">
                  已检测到已配置的本地模型文件，请点击下方按钮直接一键加载并开启门禁安检：
                </p>

                {gemmaState.status === 'loading' ? (
                  <div className="gate-loading">
                    <LoaderCircle className="spin" size={24} />
                    <span>{gemmaState.message || '正在读取模型权重并编译 WebGPU 计算图…'}</span>
                    {typeof gemmaState.progress === 'number' && gemmaState.progress > 0 && (
                      <b>{Math.round(gemmaState.progress * 100)}%</b>
                    )}
                  </div>
                ) : (
                  <>
                    <button
                      className="primary-btn gate-load-btn"
                      onClick={() => load()}
                    >
                      <Zap size={16} /> 立即加载本地 Gemma 模型并进入警卫室
                    </button>
                    <div>
                      <button
                        className="gate-config-btn"
                        onClick={() => {
                          onOpenModel?.();
                          window.dispatchEvent(new CustomEvent('open-model-modal'));
                        }}
                      >
                        <Settings size={13} /> 更换模型或配置
                      </button>
                    </div>
                  </>
                )}
              </>
            ) : (
              <>
                <p className="gate-sub">
                  当前尚未配置或选择本地模型文件，无法开启门禁安检。请点击下方按钮打开模型配置：
                </p>

                <button
                  className="primary-btn gate-load-btn"
                  onClick={() => {
                    onOpenModel?.();
                    window.dispatchEvent(new CustomEvent('open-model-modal'));
                  }}
                >
                  <Settings size={16} /> 打开模型配置
                </button>
              </>
            )}

            {gemmaState.status === 'error' && (
              <p className="gate-error">{gemmaState.message}</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 计算耐心条视觉状态
  const patiencePercent = Math.max(0, Math.min(100, state.patience));
  let patienceColorClass = 'safe';
  let patienceStatusDesc = '情绪相对平静，配合问话';
  if (patiencePercent <= 0) {
    patienceColorClass = 'danger';
    patienceStatusDesc = '💥 怒气爆棚！拒绝配合，扬言投诉！';
  } else if (patiencePercent <= 30) {
    patienceColorClass = 'danger';
    patienceStatusDesc = '⚠️ 极度不耐烦，濒临爆发边缘';
  } else if (patiencePercent <= 65) {
    patienceColorClass = 'warning';
    patienceStatusDesc = '🤨 略显烦躁，觉得保安事多';
  }

  const handleAsk = async (questionText: string, trap?: TrapOption) => {
    if (!questionText.trim() || state.questionsLeft <= 0 || state.status !== 'inspecting' || isAsking) return;

    const lowerQ = questionText.toLowerCase();
    const hasProfanity =
      lowerQ.includes('他妈') ||
      lowerQ.includes('操') ||
      lowerQ.includes('死') ||
      lowerQ.includes('滚') ||
      lowerQ.includes('神经病');
    const isAbsurdTrap =
      lowerQ.includes('辞职') || lowerQ.includes('螺丝刀') || lowerQ.includes('还钱') || lowerQ.includes('借');

    let patienceDelta = trap?.patienceCost ?? 10;
    if (hasProfanity) patienceDelta = Math.max(patienceDelta, 25);
    else if (isAbsurdTrap) patienceDelta = Math.max(patienceDelta, 20);

    const nextPatience = Math.max(0, state.patience - patienceDelta);

    // 获取目标住户的 3 大官方档案维度细节，确保100%透明传递给模型
    const targetJob = currentRecord?.job || '未知工作';
    const targetNeighbor = currentRecord?.neighbor || '无邻居记录';
    const targetSecret = currentRecord?.secretDetail || '无特殊档案隐秘';
    const targetPersona = currentRecord?.persona || '普通住户';

    // 格式化伪人已知情报的具体文本细节
    const knownDetailsList: string[] = [];
    if (visitor.knownDimensions?.includes('job')) {
      knownDetailsList.push(`【职业作息细节】：${targetJob}`);
    }
    if (visitor.knownDimensions?.includes('neighbor')) {
      knownDetailsList.push(`【邻里社交细节】：${targetNeighbor}`);
    }
    if (visitor.knownDimensions?.includes('secret')) {
      knownDetailsList.push(`【私人档案隐秘/习惯弱点】：${targetSecret}`);
    }
    const knownDetailsText = knownDetailsList.length > 0 ? knownDetailsList.join('\n   - ') : '尚未掌握具体细节（全盲）';

    setStreamedThinking('');
    setIsAsking(true);
    try {
      const thinkingInstruction = enableAiThinking
        ? `\n\n【心理思考链 (Thinking Chain)】：
你可以在回答前进行深度内心推演（例如分析保安是否在用逻辑陷阱套你的话、比对你手头掌握的情报细节与盲区、权衡你是该编造掩饰还是愤怒反驳）。请在 <thought>...</thought> 标签内进行内心推演，闭合标签后再输出你的最终应答。`
        : '';

      const systemPrompt = `你现在正在硬核运行《That's Not My Neighbor 伪人公寓安检员》。
你扮演警卫室防弹玻璃外的敲门访客，隔着对讲机与保安（玩家）交流。

【住户大楼登记存根（左侧档案簿）】
- 💼 真实职业作息：${targetJob}
- 🚪 真实邻里关系：${targetNeighbor}
- 🔑 档案私人隐秘：${targetSecret}
- 🎭 性格特征与禁忌 (Persona)：${targetPersona}

【访客当前状态】
- 自称身份：${visitor.roomClaimed} 室住户【${visitor.nameClaimed}】。
- 你的真实身份：${visitor.trueNature}（是否为伪人拟态怪：${visitor.isDoppelganger ? '是 (伪人拟态怪)' : '否 (真正人类)'}）。
- 外貌异样破绽：${visitor.visualFlaw}。
- 当前耐心值：${nextPatience} / 100。

${
  visitor.isDoppelganger
    ? `【伪人专属行为准则 (机制一 & 机制三)】
1. 情报掌握与盲区 (概率盲区)：
   - 你在潜入前做过针对性侦察，【你已熟练掌握的情报细节】：
   - ${knownDetailsText}
   - 【你的情报盲区（你完全不知道的事）】：${visitor.blindspotDetail || '无'}。
   - 【已知维度的应对】：如果保安问到你已知的情报（如职业、邻里、或隐秘“${targetSecret}”），你必须像真人一样立即反驳并纠正保安！切勿顺从！
   - 【盲区维度的应对】：如果保安问到你的盲区，你不知道真相，只能根据直觉含糊其辞、顺竿胡编或强行圆场，从而暴露破绽。
2. 人设缺陷 (Persona & 讨好本能)：
   - 你的核心指令是“不惜代价讨好保安进门”。
   - 如果保安出言不逊、使用脏话粗口（如“他妈的/找死”）或态度恶劣，你因为害怕冲突被拒，【绝对不敢像正常业主那样发火】，反而会低声下气、讨好陪笑或生硬客气——这正是高级伪人的致命破绽！`
    : `【真实人类行为准则 (机制二 & 机制四)】
1. 真实生活记忆：你就是真正的【${visitor.nameClaimed}】！上面档案中记录的一切（职业“${targetJob}”、邻里“${targetNeighbor}”、隐秘“${targetSecret}”）全都是你切切实实的生活记忆与习惯！保安若问起这些，你可以清晰对答或驳斥保安的谬误。
2. 当前生理/精神状态：【${visitor.stateTitle || '正常'}】 - ${visitor.stateDescription || '正常'}。
   - 【此状态下的可能反应/假阳性表现】：${visitor.reactionToTraps}
3. 真实人类脾气 (Persona)：
   - 档案性格：${targetPersona}。
   - 如果保安出言不逊、说粗口脏话、或者反复无理取闹找茬，你作为合法住户会极度反感愤怒，当场严肃训斥或抗议！
   - 如果当前耐心值已降至0（当前为 ${nextPatience}），你彻底拒绝再回答任何问题，怒斥保安并威胁立刻打电话给物业经理投诉！`
}

【回复要求】：
请以访客第一人称口吻回答（可带括号描写神态动作，如（眼神闪烁）或（怒拍玻璃）），保持在1-2句话内，极富戏剧张力与心理博弈感。拒绝格式化死板腔调。${thinkingInstruction}`;

      const res = await chat({
        systemPrompt,
        prompt: `保安在对讲机里盘问你：“${questionText}”`,
        maxTokens: enableAiThinking ? 1024 : 256,
        temperature: enableAiThinking ? 1.0 : 0.7,
        topP: 0.95,
        topK: 64,
        enableThinking: enableAiThinking,
        message: `访客正在回答对讲机…`,
        onToken: enableAiThinking
          ? (tok) => {
              const { thinking } = extractThinkingAndSpeech(tok);
              if (thinking) setStreamedThinking(thinking);
            }
          : undefined,
      });

      const { thinking: extractedThought, speech: extractedSpeech } = extractThinkingAndSpeech(res.output);
      const replyText =
        extractedSpeech.trim() ||
        res.output.replace(/<thought>[\s\S]*?<\/thought>/gi, '').trim() ||
        '（对方低头沉默片刻，神情古怪…）';

      setState(prev => ({
        ...prev,
        questionsLeft: prev.questionsLeft - 1,
        patience: nextPatience,
        dialogue: [
          ...prev.dialogue,
          {
            id: `q_${Date.now()}`,
            sender: 'player',
            text: questionText,
            isTrap: !!trap,
            isPersonaTest: hasProfanity,
          },
          {
            id: `a_${Date.now()}`,
            sender: 'visitor',
            text: replyText,
            emotion: nextPatience <= 0 ? 'angry' : undefined,
            thinking: enableAiThinking ? (extractedThought || undefined) : undefined,
          },
        ],
      }));
    } catch (e: any) {
      console.error('AI visitor generation failed:', e);
      setState(prev => ({
        ...prev,
        dialogue: [
          ...prev.dialogue,
          {
            id: `err_${Date.now()}`,
            sender: 'visitor',
            text: `（对讲机传来杂音啸叫：${e?.message || '模型生成超时或异常'}，请重试对讲）`,
          },
        ],
      }));
    } finally {
      setIsAsking(false);
      setStreamedThinking('');
    }

    setCustomQuestion('');
  };

  const handleDecision = (decision: 'admit' | 'quarantine') => {
    setState(prev => resolveInspectorDecision(prev, decision));
  };

  const handleNext = () => {
    setStreamedThinking('');
    setActiveThinkingModal(null);
    setState(prev => nextInspectorVisitor(prev));
  };

  return (
    <div className="booth-container immersive-scene scene-doppelganger">
      {/* 左侧：残缺的《大楼住户登记册》 */}
      <div className="registry-book-panel">
        <div className="book-title">
          <BookOpen size={16} /> 大楼住户登记档案 (存根)
        </div>

        {state.records.map(rec => (
          <div key={rec.room} className="record-card">
            <div className="record-header">
              <span>
                {rec.avatarEmoji} {rec.name}
              </span>
              <span className="room-badge">{rec.room} 室</span>
            </div>
            <div>💼 职业: {rec.job}</div>
            <div>🚪 邻里: {rec.neighbor}</div>
            <div className="record-secret">🔑 隐秘: {rec.secretDetail}</div>
            <div className="record-persona">🎭 人格禁忌: {rec.persona}</div>
          </div>
        ))}
      </div>

      {/* 中间：警卫室门禁防弹玻璃 & 对讲机 */}
      <div className="booth-peephole-zone">
        {/* 机制四：住户耐心与愤怒度监测仪表盘 */}
        <div className="patience-bar-container">
          <div className="patience-header">
            <span>
              <HeartPulse size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              门外住户耐心值: {patiencePercent}%
            </span>
            <span style={{ fontSize: '10px', color: patiencePercent <= 30 ? '#f87171' : '#94a3b8' }}>
              {patiencePercent <= 0 ? '拒答状态' : '对讲连接中'}
            </span>
          </div>
          <div className="patience-track">
            <div
              className={`patience-fill ${patienceColorClass}`}
              style={{ width: `${patiencePercent}%` }}
            />
          </div>
          <div className="patience-status-text" style={{ color: patiencePercent <= 30 ? '#fb7185' : '#86efac' }}>
            {patienceStatusDesc}
          </div>
        </div>

        <div className="security-glass-window">
          <div className="glass-scanlines" />
          <span className="visitor-avatar-large">{visitor.avatarEmoji}</span>
          <div className="visitor-badge-strip">
            门外自称：{visitor.roomClaimed} 室 · {visitor.nameClaimed}
            {visitor.stateBadge && (
              <span style={{ marginLeft: 6, color: '#fde047' }}>
                ({visitor.stateBadge})
              </span>
            )}
          </div>
        </div>

        {/* 监控对讲对话历史 */}
        <div className="dialogue-monitor">
          {state.dialogue.map(d => (
            <div key={d.id} className={`monitor-line ${d.sender}`}>
              <b>{d.sender === 'player' ? '保安 (你)' : '门外访客'}:</b> {d.text}
              {d.thinking && (
                <button
                  className="vote-thought-btn"
                  style={{ marginLeft: 8, fontSize: '10px', padding: '2px 6px', verticalAlign: 'middle', cursor: 'pointer' }}
                  onClick={() =>
                    setActiveThinkingModal({
                      title: `门外访客 (${visitor.nameClaimed}) 对讲心声推演`,
                      subtitle: `针对该盘问时的内心算计独白`,
                      content: d.thinking!,
                    })
                  }
                  title="点击偷看访客在对讲机背后的真实思维链推演"
                >
                  <Brain size={11} /> 偷听内心推演
                </button>
              )}
            </div>
          ))}
          {isAsking && (
            <div className="monitor-line visitor thinking">
              <b>门外访客:</b>{' '}
              {enableAiThinking && streamedThinking ? (
                <span className="streamed-thinking-text">
                  <Brain size={13} className="spin" /> 对方正在极力盘算推演对策… (思维链 {streamedThinking.length} 字)
                </span>
              ) : (
                '（对讲机沙沙作响，对方正在思考组织语言… ⚡ AI推演中）'
              )}
            </div>
          )}
        </div>

        {/* 盘问输入框 */}
        {state.status === 'inspecting' && (
          <div className="intercom-input-bar">
            <input
              type="text"
              placeholder="按对讲机发言（可尝试盲区试探、借物测试或故意激怒）…"
              value={customQuestion}
              onChange={e => setCustomQuestion(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleAsk(customQuestion)}
              disabled={isAsking || state.questionsLeft <= 0}
            />
            <button
              onClick={() => handleAsk(customQuestion)}
              disabled={isAsking || state.questionsLeft <= 0 || !customQuestion.trim()}
            >
              {isAsking ? '对方应答中…' : '对讲盘问'}
            </button>
          </div>
        )}
      </div>

      {/* 右侧：操作把手与逻辑陷阱快捷键 */}
      <div className="booth-control-levers">
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <div className="questions-counter" style={{ flex: 1, margin: 0, padding: '7px 10px', fontSize: '11px', textAlign: 'left' }}>
            🎙️ 电量: 剩余 {state.questionsLeft} / 5 次质询
          </div>
          <button
            className={`secondary-btn thinking-toggle-pill ${enableAiThinking ? 'active' : ''}`}
            style={{ fontSize: '11px', padding: '6px 10px', height: 'auto', borderRadius: '6px', cursor: 'pointer', whiteSpace: 'nowrap' }}
            onClick={() => setEnableAiThinking(v => !v)}
            title="开启后，访客/伪人将在应答对讲前进行深度内心推演（思维链），可点击偷听内心戏"
          >
            <Brain size={13} />
            <span>思维链: {enableAiThinking ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        <div className="trap-shortcuts">
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <Sparkles size={13} color="#facc15" /> 策略试探手段 (注意耐心消耗):
          </span>
          {SUGGESTED_TRAPS.map((trap, idx) => {
            let tagClass = 'tag-blindspot';
            let tagText = '盲区探查';
            if (trap.type === 'false_positive_casual') {
              tagClass = 'tag-false-positive';
              tagText = '假阳性干扰';
            } else if (trap.type === 'persona_profanity') {
              tagClass = 'tag-persona';
              tagText = '人格挑衅';
            } else if (trap.type === 'absurd_job') {
              tagClass = 'tag-absurd';
              tagText = '荒谬找茬';
            }

            return (
              <button
                key={idx}
                className="trap-btn-enhanced"
                onClick={() => handleAsk(trap.promptText, trap)}
                disabled={isAsking || state.questionsLeft <= 0 || state.status !== 'inspecting'}
              >
                <div className="trap-btn-header">
                  <span className={`trap-type-tag ${tagClass}`}>{tagText}</span>
                  <span className="trap-cost-text">-{trap.patienceCost} 耐心</span>
                </div>
                <div style={{ fontWeight: 600, color: '#f8fafc' }}>{trap.promptText}</div>
                <div className="trap-expl-text">{trap.explanation}</div>
              </button>
            );
          })}
        </div>

        {/* 最终抉择控制杆 */}
        <div className="decision-actions">
          <button
            className="open-gate-btn"
            onClick={() => handleDecision('admit')}
            disabled={state.status !== 'inspecting'}
          >
            🟢 准许进入 (Open Gate)
          </button>
          <button
            className="quarantine-btn"
            onClick={() => handleDecision('quarantine')}
            disabled={state.status !== 'inspecting'}
          >
            🔴 紧急隔离 / 拉响警报 (Quarantine)
          </button>
        </div>

        <div className="booth-score-badge">
          🛡️ 拯救人类: {state.score.saved} 人 | 💀 伪人伤亡: {state.score.dead} 起 | ⚠️ 误抓好人: {state.score.wrongQuarantine} 起
        </div>
      </div>

      {/* 结算弹窗与案情深度复盘 */}
      {state.status === 'outcome' && (
        <div className="outcome-banner">
          <div className={`outcome-card ${state.outcome === 'admitted_monster' ? 'monster-kill' : 'success'}`}>
            {state.outcome === 'admitted_monster' && (
              <>
                <span className="modal-icon">🩸👾</span>
                <h3>大楼沦陷！你放进了一只伪人拟态怪！</h3>
                <p>门外人是【{visitor.trueNature}】！它虽然做足了功课，但你未能命中它的情报盲区或识破其伪善面具！</p>
              </>
            )}

            {state.outcome === 'quarantined_monster' && (
              <>
                <span className="modal-icon">🏆🛡️</span>
                <h3>警报生效！成功识破并捕获伪人！</h3>
                <p>干得漂亮！门外的人是【{visitor.trueNature}】！你精准洞悉了它的盲区与伪装破绽，守护了大楼的安全！</p>
              </>
            )}

            {state.outcome === 'admitted_human' && (
              <>
                <span className="modal-icon">✅😊</span>
                <h3>放行正确！真住户平安回家！</h3>
                <p>门外的人确实是真正的【{visitor.nameClaimed}】。即便身处疲劳或情绪波动中，你依然做出了明智判断！</p>
              </>
            )}

            {state.outcome === 'quarantined_human' && (
              <>
                <span className="modal-icon">⚠️👴</span>
                <h3>误抓好人！真住户被关进了隔离室！</h3>
                <p>
                  门外的人是真正的【{visitor.nameClaimed}】！
                  你被他疲倦/暴躁下的随口敷衍（假阳性）误导了，住户明天肯定会向物业严肃投诉你！
                </p>
              </>
            )}

            {/* 案情深度复盘 */}
            <div className="outcome-debrief-container">
              <div className="debrief-title">
                <ShieldAlert size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                【安检案情深度复盘 (Debrief)】
              </div>
              <div className="debrief-item">
                <span className="debrief-label">真实身份:</span>
                <span className="debrief-content">{visitor.trueNature}</span>
              </div>
              <div className="debrief-item">
                <span className="debrief-label">肉眼破绽:</span>
                <span className="debrief-content">{visitor.visualFlaw}</span>
              </div>
              {visitor.isDoppelganger ? (
                <>
                  <div className="debrief-item">
                    <span className="debrief-label">情报掌握:</span>
                    <span className="debrief-content">
                      已背熟 {formatKnownDimensions(visitor.knownDimensions)} 维度信息（因此能像真人一样应对相应问题！）
                    </span>
                  </div>
                  <div className="debrief-item">
                    <span className="debrief-label">情报盲区:</span>
                    <span className="debrief-content" style={{ color: '#f87171', fontWeight: 'bold' }}>
                      {visitor.blindspotDetail || '无事实盲区，但败在人设无法经受性格挑衅'}
                    </span>
                  </div>
                  <div className="debrief-item">
                    <span className="debrief-label">人设缺陷:</span>
                    <span className="debrief-content">{visitor.personaTestReaction}</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="debrief-item">
                    <span className="debrief-label">生理状态:</span>
                    <span className="debrief-content" style={{ color: '#fde047' }}>
                      {visitor.stateTitle ? `${visitor.stateTitle} - ${visitor.stateDescription}` : (visitor.stateDescription || '正常')}
                    </span>
                  </div>
                  <div className="debrief-item">
                    <span className="debrief-label">假阳性干扰:</span>
                    <span className="debrief-content">{visitor.reactionToTraps}</span>
                  </div>
                </>
              )}
              {state.dialogue.some(d => d.thinking) && (
                <div className="debrief-item">
                  <span className="debrief-label">心声独白:</span>
                  <span className="debrief-content" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {state.dialogue
                      .filter(d => d.thinking)
                      .map((d, idx) => (
                        <button
                          key={d.id || idx}
                          className="vote-thought-btn"
                          onClick={() =>
                            setActiveThinkingModal({
                              title: `第 ${idx + 1} 轮对讲内心独白 (${visitor.nameClaimed})`,
                              subtitle: `表面答复：“${d.text}”`,
                              content: d.thinking!,
                            })
                          }
                        >
                          <Brain size={11} /> 偷听第 {idx + 1} 轮推演
                        </button>
                      ))}
                  </span>
                </div>
              )}
            </div>

            <button className="primary-btn" onClick={handleNext} style={{ marginTop: 14 }}>
              接待下一位进楼人员 <ArrowRight size={15} />
            </button>
          </div>
        </div>
      )}

      {/* 偷看内心推演全屏弹窗 */}
      {activeThinkingModal && (
        <div className="modal-backdrop" onClick={() => setActiveThinkingModal(null)}>
          <div className="thinking-modal-card" onClick={e => e.stopPropagation()}>
            <div className="thinking-modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="brain-badge">
                  <Brain size={18} />
                </div>
                <div>
                  <h4 style={{ margin: 0, fontSize: '14px', color: '#f1f5f9' }}>{activeThinkingModal.title}</h4>
                  <small style={{ color: '#94a3b8', fontSize: '11px' }}>{activeThinkingModal.subtitle}</small>
                </div>
              </div>
              <button
                className="icon-button"
                onClick={() => setActiveThinkingModal(null)}
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 4 }}
              >
                <X size={16} />
              </button>
            </div>
            <div className="thinking-modal-content">
              <pre className="thinking-content-box">
                {activeThinkingModal.content}
              </pre>
            </div>
            <div className="thinking-modal-footer">
              <small style={{ color: '#64748b', fontSize: '11px' }}>
                💡 由本地 Gemma 模型原生思维链生成的真实心理活动 (Thinking Chain)
              </small>
              <button
                className="secondary-btn"
                onClick={() => setActiveThinkingModal(null)}
                style={{ padding: '6px 14px', fontSize: '12px' }}
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
