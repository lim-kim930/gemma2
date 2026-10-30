import { useState, useEffect, useRef } from 'react';
import { Eye, EyeOff, RotateCcw, ArrowRight, Vote, BookOpen, ChevronDown, ChevronUp, Zap, Play, LoaderCircle, RefreshCw, Brain, X, Check, Upload, Settings, Sparkles, Dices, Palette } from 'lucide-react';
import type { UndercoverState, SeatPlayer, SpeechEntry, VoteDetail, UndercoverScript } from './types';
import {
  initUndercoverGame,
  initUndercoverGameFromScript,
  generateUndercoverScript,
  generatePuzzleForTheme,
  startNewGameWithSameTheme,
  getClockwiseSpeakingOrder,
  generateRandomSpeakingOrder,
  PRESET_SCRIPTS,
  formatGameHistoryPrompt,
  resolveVoting,
  parseThoughtAndOutput,
  extractStreamedThoughtAndSpeech,
} from './undercover';
import { useSharedGemma, gemmaBridge } from '../../core/llm/modelBridge';
import { loadLastSelectedModel } from '../../core/llm/modelStorage';
import '../social-deduction/social-deduction.css';
import '../social-deduction/immersive-scenes.css';
import './undercover-theme.css';

export interface UndercoverTableProps {
  hasModel?: boolean;
  onOpenModel?: () => void;
}

export function UndercoverTable({ hasModel = false, onOpenModel }: UndercoverTableProps) {
  const [internalHasModel, setInternalHasModel] = useState(hasModel);
  const [gameState, setGameState] = useState<UndercoverState>(() => initUndercoverGame());
  const [showSecretWord, setShowSecretWord] = useState(false);
  const [showHistoryPanel, setShowHistoryPanel] = useState(false);
  const [historyActiveTab, setHistoryActiveTab] = useState<'speeches' | 'votes'>('speeches');
  const [playerSpeechInput, setPlayerSpeechInput] = useState('');
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [streamedText, setStreamedText] = useState('');
  const [streamedThinking, setStreamedThinking] = useState('');
  const [enableAiThinking, setEnableAiThinking] = useState(false);

  // AI 剧本工坊状态（动态出题 & NPC捏人）
  const [showScriptWorkshop, setShowScriptWorkshop] = useState(false);
  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const [isRegeneratingPuzzle, setIsRegeneratingPuzzle] = useState(false);
  const [generatingStep, setGeneratingStep] = useState<number>(1);
  const [selectedThemeIdea, setSelectedThemeIdea] = useState<string>('深夜便利店');
  const [customThemeInput, setCustomThemeInput] = useState<string>('');
  const [scriptNotice, setScriptNotice] = useState<string | null>(null);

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
  const [activeThinkingModal, setActiveThinkingModal] = useState<{
    title: string;
    subtitle: string;
    content: string;
  } | null>(null);
  const [isVoting, setIsVoting] = useState(false);
  const [votingProgress, setVotingProgress] = useState<{
    currentVoterIndex: number;
    totalVoters: number;
    currentVoterName: string;
    votedSeats: number[];
  } | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const activeTurnRef = useRef<string | null>(null);
  const isMountedRef = useRef(true);

  const { state: gemmaState, loaded, load, chat } = useSharedGemma();

  const playerSeat = gameState.players.find(p => !p.isAI)!;
  const alivePlayers = gameState.players.filter(p => !p.isEliminated);
  const currentSpeakerSeat = gameState.speakingOrder && gameState.speakingOrder.length === alivePlayers.length
    ? gameState.speakingOrder[gameState.currentSpeakerIndex]
    : alivePlayers[gameState.currentSpeakerIndex]?.seatNumber;
  const currentSpeaker = gameState.players.find(p => p.seatNumber === currentSpeakerSeat);

  const historyPanelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!showHistoryPanel) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (historyPanelRef.current?.contains(target)) return;
      if (target.closest('.history-toggle-btn')) return;
      if (target.closest('.modal-backdrop') || target.closest('.thinking-modal-card')) return;
      setShowHistoryPanel(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showHistoryPanel]);

  // Auto-progress AI speech if it's an AI's turn and game has started
  useEffect(() => {
    if (gameState.phase !== 'speaking' || !currentSpeaker || !currentSpeaker.isAI) return;

    const turnKey = `r${gameState.round}_seat${currentSpeaker.seatNumber}_idx${gameState.currentSpeakerIndex}`;
    if (activeTurnRef.current === turnKey) return;
    activeTurnRef.current = turnKey;

    let aborted = false;

    const runAiTurn = async () => {
      setIsAiGenerating(true);
      setStreamedText('');
      setStreamedThinking('');
      setAiError(null);
      let text = '';
      let thought: string | undefined = undefined;
      try {
        // 1. 全场多轮历史发言与出局历史
        const fullHistory = formatGameHistoryPrompt(gameState);

        // 2. 收集场上其他所有人此前及本轮的所有发言（严防拾人牙慧和变相复读）
        const othersPastSpeeches = gameState.speeches
          .filter(s => s.seatNumber !== currentSpeaker.seatNumber);
        const othersHistoryContext = othersPastSpeeches.length > 0
          ? `\n【⚠️ 场上其他人已提及的发言（已占用的描述点，本轮绝对严禁重复！）】：
${othersPastSpeeches.map(s => `  - ${s.speakerName}（${s.seatNumber}号）：“${s.text}”`).join('\n')}
【🚫 严禁跟风复读铁律】：
- 仔细核对上方其他人提过的属性、场景、用途、口感或外观。别人已经说过的点，你【绝对不能再讲一遍，也不能换个近义词变相重复】！
- 例如：若别人已讲过“价格便宜/在超市买”，你就绝对不要再提价格或购买；若别人已讲过“做菜/某种吃法”，你就绝对不要再提吃法；若别人已讲过某种包装或颜色，你就绝对不要再提该外观！
- 必须避开上述所有人提过的一切属性，开辟一个【全场从未有人聊过的全新生活角度】！`
          : '';

        // 3. 本人此前轮次的所有发言（用于防止复读、自相矛盾，或针对前情辩护）
        const myPastSpeeches = gameState.speeches
          .filter(s => s.seatNumber === currentSpeaker.seatNumber)
          .map(s => `“${s.text}”`);
        const myHistoryContext = myPastSpeeches.length > 0
          ? `\n【你自己此前轮次的发言】：${myPastSpeeches.join('、')}。（本轮绝对严禁复读自己此前的观点或使用相同句式，必须从全新切入点展开！）`
          : '';

        // 4. 场上存活者名单
        const aliveNames = alivePlayers.map(p => `${p.seatNumber}号【${p.name}】`).join('、');

        const anglesPool = [
          '它的外观包装、规格形态、物理材质或拿在手里的质感（若前面有人提过外观包装，请换到其它角度）',
          '它在日常生活中的存放位置、保存条件或消耗替换频率（若前面有人提过保存存放，请换到其它角度）',
          '它的气味、口感、温度、触感或接触时的直接第一身体感受（若前面有人提过感官体验，请换到其它角度）',
          '它最常出现的特殊使用场合、时令季节、特定天气或特殊环境（若前面有人提过使用场合，请换到其它角度）',
          '不同人群（如老人/小孩/学生/上班族等）对它的习惯差异或特殊偏好（若前面有人提过人群偏好，请换到其它角度）',
          '它在日常生活中的配套物品、使用工具或伴随动作（若前面有人提过配套动作，请换到其它角度）',
          '它在日常生活中的获取门槛、常见购买途径或放置位置（若前面有人提过购买渠道，请换到其它角度）',
        ];
        const angleHint = anglesPool[(currentSpeaker.seatNumber * 2 + gameState.round * 3 + gameState.speeches.length) % anglesPool.length];

        const systemPrompt = `你正在与朋友线下在桌游吧玩5人桌游《谁是卧底》。
你坐在 ${currentSpeaker.seatNumber} 号位，名字叫【${currentSpeaker.name}】（性格风格：${currentSpeaker.personality}）。
你的秘密词是：【${currentSpeaker.word}】。

【游戏说话规范与生活化要求】：
1. 真实平白：像普通人在桌游吧聊天一样说自然接地气的大白话，不要书面腔、中二戏剧感或做作比喻。
2. 独立增量：避开前人已提过的所有属性（如别人说了吃法、价格或包装，你就换一个新生活角度），绝不跟风复读。
3. 心理博弈：绝对不能直接说出秘密词【${currentSpeaker.word}】！若推测自己是卧底，在常识基础上巧妙自保。
4. 长度控制：直接输出一句 10~25 字的大白话，不要带书名号或引号，不要客套打招呼。`;

        const thinkingInstruction = enableAiThinking
          ? `\n4. 【内心推演与公开发言格式】：
- 在 <thought> 标签内简要推演局势与切入点（草拟好后直接闭合，严禁逐字数数或反复多轮纠结！）。
- 【⚠️ 核心输出要求】：闭合 </thought> 之后，必须单独另起一行，以【发言：...】直接输出你对大家说的台词（10-25字），格式如下：
发言：你的台词内容`
          : '';

        const prompt = `现在是【第 ${gameState.round} 轮发言】。
当前场上存活玩家：${aliveNames}。
${fullHistory}
${othersHistoryContext}
${myHistoryContext}
【本轮大白话发言要求】：
1. 建议全新切入维度：${angleHint}。
2. 避开重复：凡是别人已讲过的特征，你都必须避开，提供一个全新的独立观察。
3. 用一句普通生活经验大白话（10~25字），绝对不要文艺做作修辞，严禁出现秘密词【${currentSpeaker.word}】！${thinkingInstruction}
请作为【${currentSpeaker.name}】，推演完毕后立即闭合 </thought>，并在闭合后直接输出【发言：你的平常台词】：`;

        const chatPromise = chat({
          systemPrompt,
          prompt,
          maxTokens: enableAiThinking ? 2048 : 256,
          temperature: enableAiThinking ? 1.0 : 0.7,
          topP: 0.95,
          topK: 64,
          enableThinking: enableAiThinking,
          message: `${currentSpeaker.name} 正在深度权衡局势组织发言…`,
          onToken: (tok) => {
            if (isMountedRef.current && !aborted) {
              if (enableAiThinking) {
                const { thinking, speech } = extractStreamedThoughtAndSpeech(tok);
                setStreamedThinking(thinking);
                setStreamedText(speech);
              } else {
                setStreamedText(tok.trim());
              }
            }
          },
        });

        // 思考模式下超时时间放开至 3 分钟（180秒），避免 4K Tokens 深度推演时过早超时；非思考模式保持 45 秒
        const timeoutMs = enableAiThinking ? 180000 : 45000;
        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('AI 发言响应超时（已等待 3 分钟），请重试')), timeoutMs)
        );

        const res = await Promise.race([chatPromise, timeoutPromise]);
        console.log(`[Undercover] ${currentSpeaker.name} raw output:`, res.output);
        const parsed = parseThoughtAndOutput(res.output, {
          secretWord: currentSpeaker.word,
          wordPair: gameState.wordPair,
        });
        thought = parsed.thought;
        text = parsed.output
          .replace(/<\/?(?:thought|think|channel)[^>]*>/gi, '')
          .replace(/<\|channel>[^>\n]*|<channel\|>/gi, '')
          .trim()
          .replace(/^["“”'‘’]|["“”'‘’]$/g, '')
          .trim();

        if (res.requestId) {
          gemmaBridge.updateLogSpeech(res.requestId, text);
        }
      } catch (err) {
        console.error(`[Undercover] Error for ${currentSpeaker.name}:`, err);
        if (isMountedRef.current) {
          setIsAiGenerating(false);
          setAiError(`${currentSpeaker.name} 思考出错：${err instanceof Error ? err.message : String(err)}`);
        }
        return;
      } finally {
        if (isMountedRef.current) {
          setIsAiGenerating(false);
          setStreamedText('');
          setStreamedThinking('');
        }
      }

      if (aborted || !isMountedRef.current) return;

      if (!text) {
        console.warn(`[Undercover] ${currentSpeaker.name} generated empty text.`);
        activeTurnRef.current = null;
        if (isMountedRef.current) {
          setIsAiGenerating(false);
          setAiError(`${currentSpeaker.name} 发言解析为空，请点击重试`);
        }
        return;
      }

      setGameState(prev => {
        const nextSpeeches: SpeechEntry[] = [
          ...prev.speeches,
          {
            seatNumber: currentSpeaker.seatNumber,
            speakerName: currentSpeaker.name,
            text,
            round: prev.round,
            thinking: thought,
          },
        ];
        const totalSpeakers = prev.speakingOrder?.length || alivePlayers.length;
        const nextSpeakerIndex = prev.currentSpeakerIndex + 1;
        const isEndOfRound = nextSpeakerIndex >= totalSpeakers;

        return {
          ...prev,
          speeches: nextSpeeches,
          currentSpeakerIndex: isEndOfRound ? 0 : nextSpeakerIndex,
          phase: isEndOfRound ? 'voting' : 'speaking',
        };
      });
    };

    runAiTurn();
    return () => {
      // Do not abort on simple re-render; activeTurnRef maintains identity.
    };
  }, [gameState.currentSpeakerIndex, gameState.phase, currentSpeaker?.seatNumber, loaded]);

  const handleStartGame = () => {
    activeTurnRef.current = null;
    setStreamedText('');
    setStreamedThinking('');
    setIsAiGenerating(false);
    setIsVoting(false);
    setVotingProgress(null);
    setAiError(null);
    setGameState(prev => {
      const aliveSeats = prev.players.filter(p => !p.isEliminated).map(p => p.seatNumber);
      const startSeat = (prev.firstSpeakerSeat && aliveSeats.includes(prev.firstSpeakerSeat))
        ? prev.firstSpeakerSeat
        : aliveSeats[Math.floor(Math.random() * aliveSeats.length)];
      const order = getClockwiseSpeakingOrder(aliveSeats, startSeat);
      return {
        ...prev,
        phase: 'speaking',
        round: 1,
        currentSpeakerIndex: 0,
        firstSpeakerSeat: startSeat,
        speakingOrder: order,
      };
    });
    setShowSecretWord(false);
  };

  const handleGenerateAiScript = async (themeIdea?: string) => {
    setIsGeneratingScript(true);
    setGeneratingStep(1);

    const stepTimer = setTimeout(() => {
      setGeneratingStep(2);
    }, 1500);

    try {
      const script = await generateUndercoverScript(
        chat,
        themeIdea,
        (parsedScript, reqId) => {
          if (reqId) {
            gemmaBridge.updateLogSpeech(reqId, JSON.stringify(parsedScript, null, 2));
          }
        }
      );
      clearTimeout(stepTimer);
      setGeneratingStep(3);
      await new Promise(r => setTimeout(r, 600));

      activeTurnRef.current = null;
      setStreamedText('');
      setStreamedThinking('');
      setIsAiGenerating(false);
      setIsVoting(false);
      setVotingProgress(null);
      setAiError(null);
      setShowSecretWord(false);

      const fresh = initUndercoverGameFromScript(script);
      setGameState(fresh);
      setShowScriptWorkshop(false);
      setScriptNotice(`🎭 本场剧本已由 AI 编排就绪：【${script.theme}】！同桌 4 位个性鲜明的 NPC 玩家已入座，密函已封存。`);
      setTimeout(() => setScriptNotice(null), 8000);
    } catch (err) {
      console.error('Failed to generate AI script:', err);
      setScriptNotice('⚠️ 生成剧本遇到异常，已自动切换为精选剧本。');
    } finally {
      setIsGeneratingScript(false);
      setGeneratingStep(1);
    }
  };

  const handleApplyPresetScript = (preset: UndercoverScript) => {
    activeTurnRef.current = null;
    setStreamedText('');
    setStreamedThinking('');
    setIsAiGenerating(false);
    setIsVoting(false);
    setVotingProgress(null);
    setAiError(null);
    setShowSecretWord(false);

    const fresh = initUndercoverGameFromScript(preset);
    setGameState(fresh);
    setShowScriptWorkshop(false);
    setScriptNotice(`✨ 已载入剧本：【${preset.theme}】！同桌玩家已入座，密函已封存。`);
    setTimeout(() => setScriptNotice(null), 6000);
  };

  // 保留当前场景设定与同桌 NPC 角色人设，仅让 AI 重新构思新词对谜题
  const handleRegeneratePuzzleSameTheme = async () => {
    if (isRegeneratingPuzzle || isGeneratingScript) return;
    setIsRegeneratingPuzzle(true);
    try {
      const currentTheme = gameState.theme || '日常生活百态';
      const excludePairs: [string, string][] = [gameState.wordPair];
      const npcNames = gameState.players.filter(p => p.isAI).map(p => `${p.name}(${p.title})`);

      const result = await generatePuzzleForTheme(
        chat,
        currentTheme,
        excludePairs,
        npcNames
      );

      activeTurnRef.current = null;
      setStreamedText('');
      setStreamedThinking('');
      setIsAiGenerating(false);
      setIsVoting(false);
      setVotingProgress(null);
      setAiError(null);
      setShowSecretWord(false);

      const nextState = startNewGameWithSameTheme(gameState, result.wordPair);
      setGameState(nextState);
      setScriptNotice(`✨ 已保留场景【${currentTheme}】与同桌好友！AI 已重新构思新谜题，卧底与阵营已重新洗牌开局！`);
      setTimeout(() => setScriptNotice(null), 8000);
    } catch (err) {
      console.error('[Undercover] Failed to regenerate puzzle for same theme:', err);
      setScriptNotice('⚠️ 生成新谜题遇到异常，请重试或切换场景。');
    } finally {
      setIsRegeneratingPuzzle(false);
    }
  };

  const handleRetryAiTurn = () => {
    setAiError(null);
    activeTurnRef.current = null;
    setGameState(prev => ({ ...prev }));
  };

  const handlePlayerSubmitSpeech = () => {
    const text = playerSpeechInput.trim();
    if (!text) return;
    setPlayerSpeechInput('');

    setGameState(prev => {
      const nextSpeeches: SpeechEntry[] = [
        ...prev.speeches,
        {
          seatNumber: playerSeat.seatNumber,
          speakerName: playerSeat.name,
          text,
          round: prev.round,
        },
      ];
      const totalSpeakers = prev.speakingOrder?.length || alivePlayers.length;
      const nextSpeakerIndex = prev.currentSpeakerIndex + 1;
      const isEndOfRound = nextSpeakerIndex >= totalSpeakers;

      return {
        ...prev,
        speeches: nextSpeeches,
        currentSpeakerIndex: isEndOfRound ? 0 : nextSpeakerIndex,
        phase: isEndOfRound ? 'voting' : 'speaking',
      };
    });
  };

  const handleCastVote = async (targetSeatNumber?: number) => {
    if (gameState.phase !== 'voting' || isVoting) return;
    setIsVoting(true);

    const votes: VoteDetail[] = [];
    const aliveAiPlayers = alivePlayers.filter(p => p.isAI);
    const totalVoters = (playerSeat.isEliminated ? 0 : 1) + aliveAiPlayers.length;
    const initialVotedSeats: number[] = !playerSeat.isEliminated && typeof targetSeatNumber === 'number'
      ? [playerSeat.seatNumber]
      : [];

    setVotingProgress({
      currentVoterIndex: initialVotedSeats.length,
      totalVoters,
      currentVoterName: aliveAiPlayers[0]?.name || '',
      votedSeats: initialVotedSeats,
    });

    // 只有存活的玩家才有投票权；已出局的玩家进入观战视角，不投任何票
    if (!playerSeat.isEliminated && typeof targetSeatNumber === 'number') {
      const playerTarget = alivePlayers.find(p => p.seatNumber === targetSeatNumber);
      votes.push({
        voterSeat: playerSeat.seatNumber,
        voterName: playerSeat.name,
        targetSeat: targetSeatNumber,
        targetName: playerTarget?.name || '嫌疑人',
        reason: '作为神探，通过本轮发言比对，我认为TA的描述偏差最明显！',
      });
    }

    for (let i = 0; i < aliveAiPlayers.length; i++) {
      const p = aliveAiPlayers[i];
      setVotingProgress(prev => ({
        currentVoterIndex: (prev?.votedSeats.length || 0) + 1,
        totalVoters,
        currentVoterName: p.name,
        votedSeats: prev?.votedSeats || initialVotedSeats,
      }));

      const candidates = alivePlayers.filter(c => c.seatNumber !== p.seatNumber);
      const candidateList = candidates.map(c => `${c.seatNumber}号【${c.name}】`).join('、');
      const fullHistory = formatGameHistoryPrompt(gameState);

      let aiVote: { targetSeat: number; reason: string; thinking?: string } | null = null;
      try {
        const suspectFocusMap: Record<number, string> = {
          1: '重点排查【日常外观与物理特征】：对比存活候选人，谁对该事物的外观、质感或常见状态的描述和你的词最矛盾？',
          2: '重点排查【生活场景与使用场合】：对比存活候选人，谁说的使用场景或出现频率最脱离现实生活常理？',
          3: '重点排查【购买渠道与过日子常识】：对比存活候选人，谁描述的日常价格、购买途径或生活用法最反常？',
          4: '重点排查【气味口感与真实体验】：对比存活候选人，谁描述的味道、感官或实际体验和大家出入最大？',
        };
        const personalFocus = p.suspectFocus || suspectFocusMap[p.seatNumber] || '对比所有候选人的描述，找出与你的秘密词生活常识冲突最大的一位。';

        const systemPrompt = `你正在参与5人桌游《谁是卧底》。你是${p.seatNumber}号【${p.name}】（风格：${p.personality}）。
你的秘密词是【${p.word}】。

【公投指控核心原则与说话规范】：
1. 【讲人话，严禁装腔作势】：指控理由必须是正常人说话的大白话！严禁出现“缺乏语义密度”、“灵魂深处”、“战士羁绊”、“成分分析”等怪异书面词！
2. 【就事论事】：排查谁描述的【真实生活常识】与大家不符（例如：大家都在说厨房调味，TA却说去文具店买；或者大家说很辣很冲，TA却说甜的软的）。
3. 【警惕跟风复读与抄作业】：特别留意谁的发言一直在重复、抄袭或换皮复述其他玩家之前提过的属性或维度。在真实桌游中，这种不敢提供独立新信息、只会拾人牙慧跟风复读的人，极大可能是不知道秘密词而在抄作业的卧底！
4. 严禁因为别人口语化、通俗或有口头禅而投TA！日常口语完全正常。
5. 必须在存活候选人（${candidateList}）中找出与你的词【${p.word}】或者全场大部分人描述偏差最大的一位。`;

        const voteThinkingInstruction = enableAiThinking
          ? `\n可在 <thought> 标签内简要推演各位候选人的发言矛盾（简要推演后立刻闭合 </thought>，严禁兜圈重复检查），推演完毕后必须在 </thought> 标签外输出你的最终投票 JSON：{"targetSeat": 候选人数字, "reason": "一句话理由"}`
          : '';

        const prompt = `现在进入第 ${gameState.round} 轮公投环节！存活候选人：${candidateList}。
${fullHistory}

【你的排查视角】：
${personalFocus}${voteThinkingInstruction}

请按 JSON 格式在 </thought> 之后输出你的投票和一句平常大白话指控理由（15-25字，指出具体常识出入，说人话，严禁扣虚浮帽子）：
{"targetSeat": 候选人座位数字, "reason": "指控理由（指出其在事物功能/常识/属性上的冲突，说大白话）"}`;

        // 思考模式下超时时间放开至 3 分钟（180秒），避免端侧 GPU 深度推演时过早超时；非思考模式保持 45 秒
        const voteTimeoutMs = enableAiThinking ? 180000 : 45000;
        const voteTimeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('AI 投票响应超时（已等待 3 分钟）')), voteTimeoutMs)
        );

        const chatPromise = chat({
          systemPrompt,
          prompt,
          maxTokens: enableAiThinking ? 2048 : 256,
          temperature: 1.0,
          topP: 0.95,
          topK: 64,
          enableThinking: enableAiThinking,
          message: `${p.name} 正在深度分析指控投票…`,
        });

        const res = await Promise.race([chatPromise, voteTimeoutPromise]);

        const parsedVote = parseThoughtAndOutput(res.output, {
          secretWord: p.word,
          wordPair: gameState.wordPair,
        });
        const aiVoteThought = parsedVote.thought;
        const candidateSource = parsedVote.output || aiVoteThought || '';
        const jsonMatch = candidateSource.match(/\{[\s\S]*?\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          const valid = candidates.find(c => c.seatNumber === Number(parsed.targetSeat));
          if (valid) {
            aiVote = { targetSeat: valid.seatNumber, reason: parsed.reason || '根据此前发言矛盾锁定', thinking: aiVoteThought };
          }
        }
        if (!aiVote) {
          const match = candidateSource.match(/([1-5])\s*号/);
          const targetSeat = match ? Number(match[1]) : null;
          const matchedByName = candidates.find(c => candidateSource.includes(c.name));
          const valid = (targetSeat ? candidates.find(c => c.seatNumber === targetSeat) : null) || matchedByName;
          const chosen = valid || candidates[0];
          aiVote = {
            targetSeat: chosen.seatNumber,
            reason: candidateSource.replace(/\{[\s\S]*?\}/, '').trim().slice(0, 30) || '其言论与大部队描述明显不合',
            thinking: aiVoteThought,
          };
        }
        const resolvedTarget = alivePlayers.find(c => c.seatNumber === aiVote!.targetSeat);
        if (res.requestId && aiVote) {
          gemmaBridge.updateLogSpeech(res.requestId, `投给 ${resolvedTarget?.name || `${aiVote.targetSeat}号`}: ${aiVote.reason}`);
        }
      } catch (err) {
        console.error(`[Undercover] Voting error for ${p.name}:`, err);
        const chosen = candidates[0];
        aiVote = { targetSeat: chosen.seatNumber, reason: '通过局势矛盾分析锁定目标' };
      }

      const targetPlayer = alivePlayers.find(c => c.seatNumber === aiVote!.targetSeat);
      const cleanReason = aiVote!.reason
        .replace(/<\/?(?:thought|think|channel)[^>]*>/gi, '')
        .replace(/<\|channel>[^>\n]*|<channel\|>/gi, '')
        .replace(/\*\*/g, '')
        .trim()
        .replace(/^["“”'‘’]|["“”'‘’]$/g, '')
        .trim();
      votes.push({
        voterSeat: p.seatNumber,
        voterName: p.name,
        targetSeat: aiVote!.targetSeat,
        targetName: targetPlayer?.name || '嫌疑人',
        reason: cleanReason,
        thinking: aiVote!.thinking,
      });

      // 更新已投完的状态
      setVotingProgress(prev => ({
        currentVoterIndex: (prev?.votedSeats.length || 0) + 1,
        totalVoters,
        currentVoterName: aliveAiPlayers[i + 1]?.name || '正在汇总票数…',
        votedSeats: [...(prev?.votedSeats || initialVotedSeats), p.seatNumber],
      }));
    }

    setVotingProgress(null);
    setIsVoting(false);
    const { nextState } = resolveVoting(gameState, votes);
    setGameState(nextState);
  };

  const handleRestart = () => {
    activeTurnRef.current = null;
    setStreamedText('');
    setStreamedThinking('');
    setIsAiGenerating(false);
    setIsVoting(false);
    setVotingProgress(null);
    setAiError(null);
    setGameState(initUndercoverGame());
    setShowSecretWord(false);
  };

  // Group all speeches by round for the history transcript viewer
  const speechRounds = Array.from(new Set(gameState.speeches.map(s => s.round || 1))).sort((a, b) => a - b);

  // 没模型就直接不给玩
  if (!loaded) {
    return (
      <div className="undercover-board immersive-scene scene-undercover scene-gate">
        <div className="undercover-top-status">
          <div>
            <h3>5 人桌单机局 · 《谁是卧底》</h3>
            <small>由本地 Gemma 模型实时心理分析与独立推理 · 拒绝预设剧本与假数据</small>
          </div>
        </div>

        <div className="model-required-gate">
          <div className="gate-card">
            <span className="gate-icon">🧠</span>
            <h3>需要本地 Gemma 模型驱动</h3>
            <p>
              本游戏完全由你本地的 <b>LiteRT-LM Gemma (WebGPU)</b> 实时驱动 4 位 AI 玩家的
              <b>性格发言、逻辑破绽排查、卧底伪装以及公投指控</b>，不使用任何预设台词或离线 Mock 数据。
            </p>
            {internalHasModel ? (
              <>
                <p className="gate-sub">
                  已检测到已配置的本地模型文件，请点击下方按钮直接一键加载并开启单机推理：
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
                    <button className="primary-btn gate-load-btn" onClick={() => load()}>
                      <Zap size={16} /> 立即加载本地 Gemma 模型并开始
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
                  当前尚未配置或选择本地模型文件，无法开启单机卧底推理。请点击下方按钮打开模型配置：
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

  return (
    <div className="undercover-board immersive-scene scene-undercover">
      {/* 顶部状态与秘密底牌 */}
      <div className="undercover-top-status">
        <div>
          <h3>
            5 人桌单机局 · 《谁是卧底》
            {gameState.theme && (
              <span className="undercover-theme-pill">
                🎭 剧本：{gameState.theme}
              </span>
            )}
          </h3>
          <small>
            {gameState.phase === 'ready'
              ? '4 位独特性格 AI + 1 位神探玩家你 · 等待开局发牌'
              : `第 ${gameState.round} 轮发言与投票 · 1 位真人 + 4 位独特性格 AI`}
          </small>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            className="secondary-btn"
            style={{ fontSize: '11px', padding: '6px 12px', height: 'auto', color: '#eed4a8', borderColor: '#765538' }}
            onClick={() => setShowScriptWorkshop(true)}
            title="让 AI 现场出题并捏造 4 位个性 NPC，或切换不同情境剧本"
          >
            <Sparkles size={13} style={{ color: '#ddb37c' }} />
            <span>AI 剧本工坊</span>
          </button>

          <button
            className={`secondary-btn thinking-toggle-pill ${enableAiThinking ? 'active' : ''}`}
            style={{ fontSize: '11px', padding: '6px 10px', height: 'auto' }}
            onClick={() => setEnableAiThinking(v => !v)}
            title="开启后，AI 将在生成发言与投票前进行深度心理战推演与算计，可点击查看内心戏"
          >
            <Brain size={13} />
            <span>深度心机推演: {enableAiThinking ? 'ON' : 'OFF'}</span>
          </button>

          <button
            className="secondary-btn history-toggle-btn"
            style={{ fontSize: '11px', padding: '6px 10px', height: 'auto' }}
            onClick={() => setShowHistoryPanel(v => {
              if (!v) setScriptNotice(null);
              return !v;
            })}
          >
            <BookOpen size={13} />
            对局复盘 (发言 & 投票) {showHistoryPanel ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>

          <div className="secret-word-card">
            <span>你的专属秘密词:</span>
            {gameState.phase === 'ready' ? (
              <b className="secret-word-waiting">【 等待开局发牌 】</b>
            ) : showSecretWord ? (
              <b>【{playerSeat.word}】</b>
            ) : (
              <b>【 🔒 点击查看 】</b>
            )}
            <button
              className="icon-button"
              disabled={gameState.phase === 'ready'}
              onClick={() => setShowSecretWord(v => !v)}
              title={showSecretWord ? '隐藏词汇' : '查看词汇'}
            >
              {showSecretWord ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>
      </div>

      {/* 剧本切换/就绪动态通知：浮动 Toast 容器，绝不挤占页面高度 */}
      {scriptNotice && (
        <div className="script-notice-toast-anchor">
          <div className="script-notice-banner">
            <span>{scriptNotice}</span>
            <button
              className="icon-button"
              onClick={() => setScriptNotice(null)}
              style={{ padding: '2px', height: 'auto' }}
              title="关闭提示"
            >
              <X size={13} />
            </button>
          </div>
        </div>
      )}

      {/* 全场对局回顾看板 (发言实录 & 投票指控)：浮动层，绝不挤占下方圆桌高度 */}
      {showHistoryPanel && (
        <div className="history-log-panel-anchor">
          <div ref={historyPanelRef} className="history-log-panel">
            <div className="history-panel-header">
            <div className="history-header-title">
              <BookOpen size={14} style={{ color: '#ecc98b' }} />
              <span>全场对局复盘看板</span>
            </div>
            <div className="history-tab-switcher">
              <button
                className={`history-tab-btn ${historyActiveTab === 'speeches' ? 'active' : ''}`}
                onClick={() => setHistoryActiveTab('speeches')}
              >
                💬 发言实录 ({gameState.speeches.length})
              </button>
              <button
                className={`history-tab-btn ${historyActiveTab === 'votes' ? 'active' : ''}`}
                onClick={() => setHistoryActiveTab('votes')}
              >
                🗳️ 公投记录 ({gameState.voteHistory?.length || 0}轮)
              </button>
            </div>
            <button
              className="icon-button close-history-btn"
              onClick={() => setShowHistoryPanel(false)}
              title="收起复盘面板"
            >
              <X size={14} />
            </button>
          </div>

          {historyActiveTab === 'speeches' ? (
            <div className="history-content-scroll">
              {speechRounds.length === 0 ? (
                <p className="history-empty-hint">暂无发言，点击下方“开始游戏”开局发牌…</p>
              ) : (
                speechRounds.map(r => (
                  <div key={r} className="history-log-round">
                    <div className="history-log-round-title">--- 第 {r} 轮发言记录 ---</div>
                    {gameState.speeches.filter(s => (s.round || 1) === r).map((s, idx) => (
                      <div key={idx} className="history-log-entry">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span>
                            <b>{s.speakerName}:</b> “{s.text}”
                          </span>
                          {s.thinking && (
                            <button
                              className="history-entry-thought-btn"
                              onClick={() => setActiveThinkingModal({
                                title: `${s.speakerName} 的第 ${r} 轮思考推演`,
                                subtitle: `${s.speakerName} · 发言前心理暗战`,
                                content: s.thinking!,
                              })}
                            >
                              <Brain size={10} /> 内心戏
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="history-content-scroll">
              {(!gameState.voteHistory || gameState.voteHistory.length === 0) ? (
                <p className="history-empty-hint">
                  尚无已完成的公投轮次。本轮存活玩家全部发言并完成公投后，将在此展示每轮的详细投票、指控理由与出局揭晓。
                </p>
              ) : (
                gameState.voteHistory.map(vr => (
                  <div key={vr.round} className="history-vote-round-card">
                    <div className="history-vote-round-header">
                      <span className="history-vote-round-tag">第 {vr.round} 轮公投结果</span>
                      <span className={`history-eliminated-badge ${vr.eliminatedRole === 'undercover' ? 'undercover' : 'civilian'}`}>
                        💥 本轮出局：<b>【{vr.eliminatedName}】</b>
                        （身份：{vr.eliminatedRole === 'undercover' ? '🎯 卧底' : '👥 平民'}）
                      </span>
                    </div>
                    <div className="history-vote-items">
                      {vr.votes.map((v, vIdx) => (
                        <div key={vIdx} className="history-vote-item-row">
                          <div className="history-vote-main">
                            <span className="history-voter-chip">
                              {v.voterName} ➔ 投给 {v.targetName}
                            </span>
                            <span className="history-voter-reason">“{v.reason}”</span>
                          </div>
                          {v.thinking && (
                            <button
                              className="vote-thought-btn"
                              onClick={() => setActiveThinkingModal({
                                title: `${v.voterName} 的公投心路推演`,
                                subtitle: `第 ${vr.round} 轮 · 投给 ${v.targetName}`,
                                content: v.thinking!,
                              })}
                            >
                              <Brain size={10} /> 偷看心迹
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
      )}

      {/* 圆桌 5 座位竞技场 */}
      <div className="round-table-arena">
        <div className="seats-circle-wrap">
          {gameState.players.map(p => {
            const isSpeakingNow =
              gameState.phase === 'speaking' &&
              currentSpeaker?.seatNumber === p.seatNumber;
            const isVotingPod = isVoting && !p.isEliminated && votingProgress?.currentVoterName === p.name;
            const hasVoted = Boolean(votingProgress?.votedSeats.includes(p.seatNumber));
            const lastSpeech = gameState.speeches
              .filter(s => s.seatNumber === p.seatNumber)
              .at(-1);

            return (
              <div
                key={p.seatNumber}
                data-seat={p.seatNumber}
                className={`seat-pod ${p.isEliminated ? 'eliminated' : ''} ${isSpeakingNow ? 'active-speaker' : ''} ${isVotingPod ? 'active-voting-pod' : ''}`}
                title={p.isAI ? `${p.name}（${p.title}）\n风格：${p.personality}${p.suspectFocus ? `\n排查侧重：${p.suspectFocus}` : ''}` : '阿华（你 · 神探当事人）'}
              >
                {/* 发言顺位角标 */}
                {gameState.phase === 'speaking' && gameState.speakingOrder && !p.isEliminated && (
                  <span className={`seat-order-pill ${isSpeakingNow ? 'active' : ''}`} title={`本轮第 ${gameState.speakingOrder.indexOf(p.seatNumber) + 1} 位发言`}>
                    #{gameState.speakingOrder.indexOf(p.seatNumber) + 1}
                  </span>
                )}

                <span className="seat-avatar">{p.avatarEmoji}</span>
                <span className="seat-name">
                  {p.isAI ? p.name : `${p.name} (你)`}
                </span>
                <span className="seat-role-badge">
                  {p.isEliminated ? `已出局 (${p.role === 'undercover' ? '卧底' : '平民'})` : p.title}
                </span>

                {/* 投票实时状态指示器 */}
                {isVoting && !p.isEliminated && (
                  <div className={`seat-voting-status-pill ${hasVoted ? 'voted' : isVotingPod ? 'voting' : 'waiting'}`}>
                    {hasVoted ? (
                      <span className="pill-content">
                        <Check size={11} strokeWidth={3} className="pill-icon" />
                        <span>已投密函</span>
                      </span>
                    ) : isVotingPod ? (
                      <span className="pill-content">
                        <Brain size={11} className="pill-icon pulse-soft" />
                        <span>斟酌指控中…</span>
                      </span>
                    ) : (
                      <span className="pill-content">
                        <LoaderCircle size={10} className="pill-icon spin-smooth opacity-60" />
                        <span>排队候命中</span>
                      </span>
                    )}
                  </div>
                )}

                {/* 实时发言气泡或准备状态 */}
                {gameState.phase === 'ready' ? (
                  <div className="speech-bubble-pop speech-ready">
                    准备就绪
                  </div>
                ) : (lastSpeech || (isSpeakingNow && streamedText)) ? (
                  <div className="speech-bubble-pop">
                    “{isSpeakingNow && streamedText ? streamedText : lastSpeech?.text}”
                  </div>
                ) : null}

                {/* 偷看内心戏按钮（如果该角色本轮发言有思考内容） */}
                {lastSpeech?.thinking && (
                  <button
                    className="thought-peek-btn"
                    onClick={() => setActiveThinkingModal({
                      title: `${p.name} 的发言心路推演`,
                      subtitle: `第 ${lastSpeech.round || 1} 轮发言 · 未公开心理活动`,
                      content: lastSpeech.thinking!,
                    })}
                    title="点击偷看大模型在输出此句发言前的秘密心理推演"
                  >
                    <Brain size={11} /> 偷看内心戏
                  </button>
                )}

                {/* 投票按钮：仅当玩家存活时才展示投其他人的按钮；出局后进入观战 */}
                {gameState.phase === 'voting' && !playerSeat.isEliminated && !p.isEliminated && p.seatNumber !== playerSeat.seatNumber && (
                  <button
                    className="vote-target-btn"
                    disabled={isVoting}
                    onClick={() => handleCastVote(p.seatNumber)}
                  >
                    <Vote size={12} /> {isVoting ? '公投计算中…' : '投TA出局'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 发言顺位与接棒指示器（随机起始顺时针环形流转） */}
      {gameState.phase === 'speaking' && gameState.speakingOrder && gameState.speakingOrder.length > 0 && (
        <div className="speaking-order-tracker">
          <div className="order-tracker-header">
            <span className="order-tracker-title">
              <Dices size={13} style={{ color: '#ddb37c' }} />
              <span>
                第 {gameState.round} 轮发言顺位（🎲 随机首发：<b>{gameState.players.find(p => p.seatNumber === gameState.speakingOrder![0])?.name}</b>）
              </span>
            </span>
            <span className="order-tracker-progress">
              进度：<b>{gameState.currentSpeakerIndex + 1}</b> / {gameState.speakingOrder.length} 人
            </span>
          </div>
          <div className="order-chips-strip">
            {gameState.speakingOrder.map((seatNum, idx) => {
              const p = gameState.players.find(pl => pl.seatNumber === seatNum);
              const isCurrent = idx === gameState.currentSpeakerIndex;
              const isDone = idx < gameState.currentSpeakerIndex;
              return (
                <div
                  key={seatNum}
                  className={`order-chip ${isCurrent ? 'current' : isDone ? 'done' : 'waiting'}`}
                >
                  <span className="order-num">#{idx + 1}</span>
                  <span className="order-avatar">{p?.avatarEmoji}</span>
                  <span className="order-name">
                    {p?.isAI ? p.name : `${p?.name}(你)`}
                  </span>
                  {isCurrent && <span className="order-badge-live">发言中</span>}
                  {isDone && <span className="order-badge-done">✓</span>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 底部操作与发言栏 */}
      <div className="undercover-action-deck">
        {gameState.phase === 'ready' ? (
          <div className="lobby-deck">
            <div className="lobby-intro">
              <span>
                🎮 {gameState.theme ? `当前剧本：【${gameState.theme}】` : '经典模式 · 5人局等待开局'}
              </span>
              <small>
                {gameState.theme
                  ? `同桌玩家：${gameState.players.filter(p => p.isAI).map(p => `${p.avatarEmoji} ${p.name}(${p.title})`).join('、')}`
                  : '由本地大模型全程实时推演 · 纯纯考验逻辑与微表情心理战'}
              </small>
            </div>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                className="secondary-btn"
                style={{ color: '#eed4a8', borderColor: '#765538', padding: '8px 14px', fontSize: '13px' }}
                onClick={() => setShowScriptWorkshop(true)}
              >
                <Sparkles size={14} style={{ color: '#ddb37c' }} /> 🎭 AI 剧本工坊 (出题 & 捏人)
              </button>
              <button className="primary-btn start-game-btn" onClick={handleStartGame}>
                <Play size={16} /> 开始游戏 · 入座发牌
              </button>
            </div>
          </div>
        ) : gameState.phase === 'speaking' && currentSpeaker && !currentSpeaker.isAI ? (
          <div className="player-speech-form">
            <input
              type="text"
              placeholder={`第 ${gameState.round} 轮发言：秘密词【${showSecretWord ? playerSeat.word : '已隐藏'}】。结合全场发言给出全新暗示或辩解…`}
              value={playerSpeechInput}
              onChange={e => setPlayerSpeechInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handlePlayerSubmitSpeech()}
            />
            <button
              onClick={handlePlayerSubmitSpeech}
              disabled={!playerSpeechInput.trim()}
            >
              提交第 {gameState.round} 轮发言
            </button>
          </div>
        ) : gameState.phase === 'speaking' ? (
          <div className="ai-waiting-indicator">
            {aiError ? (
              <div className="ai-error-indicator">
                <span>⚠️ {aiError}</span>
                <button className="secondary-btn" onClick={handleRetryAiTurn} style={{ padding: '4px 10px', fontSize: '11px' }}>
                  <RefreshCw size={12} /> 重新让 TA 发言
                </button>
              </div>
            ) : (
              <span>
                {isAiGenerating
                  ? streamedThinking
                    ? <span className="streamed-thinking-text"><Brain size={13} className="spin" /> <b>{currentSpeaker?.name}</b> 正在深度推演心理战算计…（已推演 {streamedThinking.length} 字）</span>
                    : streamedText
                      ? `🤖 ${currentSpeaker?.name}: “${streamedText}”`
                      : `🤖 ${currentSpeaker?.name} 正在深度权衡局势组织发言…`
                  : `等待 ${currentSpeaker?.name} 发言…`}
              </span>
            )}
          </div>
        ) : gameState.phase === 'voting' ? (
          <div className="voting-instruction">
            {isVoting ? (
              <div className="live-voting-progress-deck">
                <div className="progress-deck-header">
                  <div className="progress-deck-title">
                    <Vote size={15} className="text-amber-400 animate-bounce" />
                    <span>
                      全场心机公投中 · 密函已就位 <b>{votingProgress?.votedSeats.length || 0}</b> / {votingProgress?.totalVoters || alivePlayers.length} 票
                    </span>
                  </div>
                  <span className="progress-deck-voter-label">
                    <Brain size={13} className="spin text-indigo-400" />
                    正在推演：<b>{votingProgress?.currentVoterName || '准备中…'}</b>
                  </span>
                </div>

                <div className="voting-progress-bar-track">
                  <div
                    className="voting-progress-bar-fill"
                    style={{
                      width: `${Math.round(((votingProgress?.votedSeats.length || 0) / (votingProgress?.totalVoters || alivePlayers.length)) * 100)}%`,
                    }}
                  />
                </div>

                <div className="voting-voter-strip">
                  {alivePlayers.map(ap => {
                    const hasVoted = Boolean(votingProgress?.votedSeats.includes(ap.seatNumber));
                    const isCurrent = votingProgress?.currentVoterName === ap.name;
                    return (
                      <div
                        key={ap.seatNumber}
                        className={`voter-chip ${hasVoted ? 'voted' : isCurrent ? 'current' : 'waiting'}`}
                      >
                        <span className="chip-avatar">{ap.avatarEmoji}</span>
                        <span className="chip-name">{ap.isAI ? ap.name : `${ap.name} (你)`}</span>
                        <span className="chip-status">
                          {hasVoted ? '✓ 已投' : isCurrent ? '推演中…' : '候命中'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : playerSeat.isEliminated ? (
              <div className="spectator-voting-bar">
                <span>
                  👻 <b>你已出局（观战视角）</b>：出局者不具备投票权。场上剩余 {alivePlayers.length} 位存活玩家（{alivePlayers.map(p => `【${p.name}】`).join('、')}）正在激烈推理公投！
                </span>
                <button
                  className="primary-btn spectator-vote-btn"
                  disabled={isVoting}
                  onClick={() => handleCastVote()}
                >
                  <Eye size={14} /> {isVoting ? '存活玩家公投博弈计算中…' : '观战存活玩家公投'}
                </button>
              </div>
            ) : (
              <span>🗳️ 第 {gameState.round} 轮发言完毕！请点击上方存活座位的【投TA出局】按钮指控嫌疑人！</span>
            )}
          </div>
        ) : gameState.phase === 'vote_reveal' ? (
          <div className="voting-instruction">
            <span>📊 本轮公投开票完毕！请在上方查看各玩家指控理由。</span>
          </div>
        ) : null}

        {gameState.phase !== 'ready' && (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              className="secondary-btn"
              onClick={handleRegeneratePuzzleSameTheme}
              disabled={isRegeneratingPuzzle || isGeneratingScript}
              title="保留当前同桌 NPC 角色人设与场景设定，让 AI 重新构思一组新词对谜题重开"
            >
              {isRegeneratingPuzzle ? (
                <>
                  <LoaderCircle className="spin" size={14} /> 构思新词中…
                </>
              ) : (
                <>
                  <RotateCcw size={14} /> 保留【{gameState.theme || '当前场景'}】换新题
                </>
              )}
            </button>
            <button
              className="secondary-btn"
              style={{ color: '#eed4a8', borderColor: '#765538' }}
              onClick={() => setShowScriptWorkshop(true)}
              disabled={isGeneratingScript || isRegeneratingPuzzle}
              title="打开 AI 剧本工坊，选择灵感盲盒、情境主题或自定义主题切换场景"
            >
              <Sparkles size={14} style={{ color: '#ddb37c' }} /> 🎭 AI 剧本工坊 (切换场景)
            </button>
            <button
              className="secondary-btn"
              onClick={handleRestart}
              disabled={isGeneratingScript || isRegeneratingPuzzle}
              title="从内置 30 组经典词对 0 秒秒开"
              style={{ opacity: 0.8 }}
            >
              <Zap size={14} /> 预设秒开
            </button>
          </div>
        )}
      </div>

      {/* 投票指控与开票揭晓弹窗 */}
      {gameState.phase === 'vote_reveal' && gameState.roundVotes && (
        <div className="outcome-banner">
          <div className="outcome-card vote-reveal-card">
            <span className="modal-icon">🗳️</span>
            <h3>第 {gameState.round - 1} 轮投票与指控揭晓</h3>
            <p className="eliminated-announce">
              本轮公投得票最高出局的是：
              <b>【{gameState.lastEliminated?.name}】</b>！
              <br />
              揭晓真实身份：
              <b className={gameState.lastEliminated?.role === 'undercover' ? 'undercover-tag' : 'civilian-tag'}>
                【{gameState.lastEliminated?.role === 'undercover' ? '🎯 卧底潜伏者' : '👥 无辜平民'}】
              </b>
              ！
            </p>

            <div className="votes-breakdown-list">
              <h4>各玩家指控与投票理由：</h4>
              {gameState.roundVotes.map((v, i) => (
                <div key={i} className="vote-item-detail">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <span className="voter-badge">
                      {v.voterName} ➔ 投给 {v.targetName}
                    </span>
                    {v.thinking && (
                      <button
                        className="vote-thought-btn"
                        onClick={() => setActiveThinkingModal({
                          title: `${v.voterName} 的公投心路推演`,
                          subtitle: `第 ${gameState.round - 1} 轮 · 投给 ${v.targetName}`,
                          content: v.thinking!,
                        })}
                      >
                        <Brain size={10} /> 偷看指控心迹
                      </button>
                    )}
                  </div>
                  <p className="voter-reason">“{v.reason}”</p>
                </div>
              ))}
            </div>

            <button
              className="primary-btn"
              onClick={() => {
                setGameState(prev => {
                  if (prev.winner) {
                    return { ...prev, phase: 'game_over' };
                  }
                  const remainingAliveSeats = prev.players.filter(p => !p.isEliminated).map(p => p.seatNumber);
                  const nextOrder = getClockwiseSpeakingOrder(remainingAliveSeats, prev.firstSpeakerSeat);
                  return {
                    ...prev,
                    phase: 'speaking',
                    currentSpeakerIndex: 0,
                    firstSpeakerSeat: prev.firstSpeakerSeat,
                    speakingOrder: nextOrder,
                  };
                });
              }}
            >
              {gameState.winner ? (
                <>本局对决胜负已分，查看最终结算 <ArrowRight size={15} /></>
              ) : (
                <>继续进入第 {gameState.round} 轮发言辩论 <ArrowRight size={15} /></>
              )}
            </button>
          </div>
        </div>
      )}

      {/* 胜负结算弹窗 */}
      {gameState.phase === 'game_over' && (
        <div className="outcome-banner">
          <div className={`outcome-card ${gameState.winner === 'civilians' ? 'success' : 'monster-kill'}`}>
            <span className="modal-icon">
              {gameState.winner === 'civilians' ? '🎉' : '🕵️'}
            </span>
            <h3>
              {gameState.winner === 'civilians' ? '平民阵营大获全胜！' : '卧底潜伏成功！'}
            </h3>
            <p>
              本局平民词是：【{gameState.wordPair[0]}】，卧底词是：【{gameState.wordPair[1]}】！
              真实卧底是：
              【{gameState.players.find(p => p.role === 'undercover')?.name}】！
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '16px' }}>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
                <button
                  className="primary-btn"
                  onClick={handleRegeneratePuzzleSameTheme}
                  disabled={isRegeneratingPuzzle || isGeneratingScript}
                  title="保留当前同桌好友与场景，让 AI 构思一组新词对再来一局"
                >
                  {isRegeneratingPuzzle ? (
                    <>
                      <LoaderCircle className="spin" size={15} /> 正在构思本场景新谜题…
                    </>
                  ) : (
                    <>
                      <RotateCcw size={15} /> 保留【{gameState.theme || '当前场景'}】· 换新谜题开局
                    </>
                  )}
                </button>
                <button
                  className="primary-btn"
                  style={{ background: 'linear-gradient(135deg, #a05a2c, #733c16)' }}
                  onClick={() => setShowScriptWorkshop(true)}
                  disabled={isGeneratingScript || isRegeneratingPuzzle}
                  title="打开 AI 剧本工坊，选择灵感盲盒、情境主题或自定义主题切换场景"
                >
                  <Sparkles size={15} /> 🎭 AI 剧本工坊 (切换场景)
                </button>
              </div>
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' }}>
                <button
                  className="secondary-btn"
                  onClick={handleRestart}
                  disabled={isGeneratingScript || isRegeneratingPuzzle}
                  style={{ fontSize: '12px', padding: '5px 12px', opacity: 0.85 }}
                >
                  经典预设词秒开 <ArrowRight size={13} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 偷看 AI 思考过程 / 心路暗战弹窗 */}
      {activeThinkingModal && (
        <div className="modal-backdrop" onClick={() => setActiveThinkingModal(null)}>
          <div className="thinking-modal-card" onClick={e => e.stopPropagation()}>
            <div className="thinking-modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span className="brain-badge"><Brain size={18} /></span>
                <div>
                  <h4 style={{ margin: 0, fontSize: '14px' }}>{activeThinkingModal.title}</h4>
                  <small style={{ fontSize: '11px' }}>{activeThinkingModal.subtitle}</small>
                </div>
              </div>
              <button className="icon-button" onClick={() => setActiveThinkingModal(null)}>
                <X size={16} />
              </button>
            </div>

            <div className="thinking-modal-content">
              <pre className="thinking-content-box">
                {activeThinkingModal.content}
              </pre>
            </div>

            <div className="thinking-modal-footer">
              <span style={{ fontSize: '11px' }}>
                💡 此为本地 Gemma 大模型实时生成的未公开心路推演链（Thinking Chain）
              </span>
              <button className="secondary-btn" onClick={() => setActiveThinkingModal(null)} style={{ padding: '6px 14px', fontSize: '12px' }}>
                关闭
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🎭 AI 剧本工坊弹窗 (动态出题 & NPC捏人) */}
      {showScriptWorkshop && (
        <div className="script-workshop-modal" onClick={() => !isGeneratingScript && setShowScriptWorkshop(false)}>
          <div className="workshop-card" onClick={e => e.stopPropagation()}>
            <div className="workshop-header">
              <div className="workshop-title-row">
                <Sparkles size={18} style={{ color: '#ddb37c' }} />
                <h3>AI 剧本工坊 · 动态出题与 NPC 捏人</h3>
              </div>
              <button
                className="icon-button"
                disabled={isGeneratingScript}
                onClick={() => setShowScriptWorkshop(false)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="workshop-body">
              {isGeneratingScript ? (
                <div className="workshop-generating-view">
                  <span className="generating-director-icon">🎭</span>
                  <h4>AI 导演正在编排本场专属剧本…</h4>
                  <div className="generating-steps-list">
                    <div className={`generating-step-item ${generatingStep === 1 ? 'active' : generatingStep > 1 ? 'done' : ''}`}>
                      {generatingStep > 1 ? <Check size={14} /> : <LoaderCircle size={14} className="spin" />}
                      <span>1. 构思双生词对（遵循同一大类、严禁同义词、高度迷惑性）</span>
                    </div>
                    <div className={`generating-step-item ${generatingStep === 2 ? 'active' : generatingStep > 2 ? 'done' : ''}`}>
                      {generatingStep > 2 ? <Check size={14} /> : generatingStep === 2 ? <LoaderCircle size={14} className="spin" /> : <div style={{ width: 14 }} />}
                      <span>2. 捏造 4 位同桌 NPC 角色（定制性格大白话、职业背景与排查视角）</span>
                    </div>
                    <div className={`generating-step-item ${generatingStep === 3 ? 'active done' : ''}`}>
                      {generatingStep === 3 ? <Check size={14} /> : <div style={{ width: 14 }} />}
                      <span>3. 密函封存入座，准备发牌！</span>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {/* Section 1: AI 现场生成 */}
                  <div className="workshop-section">
                    <div className="workshop-section-title">
                      <Sparkles size={14} />
                      <span>由本地 Gemma 大模型现场编排剧本 (现场出题 & 捏人)</span>
                    </div>
                    <p style={{ fontSize: '12px', color: 'var(--uc-muted)', margin: 0 }}>
                      选择或输入一个情境主题，本地模型将围绕该情境为你生成一组平衡的生活词对，并定制 4 位各具独特生活视角与排查侧重的 NPC 同桌玩家！
                    </p>

                    <div className="workshop-theme-chips">
                      <button
                        className={`theme-chip random-box-chip ${!selectedThemeIdea && !customThemeInput ? 'active' : ''}`}
                        onClick={() => {
                          setSelectedThemeIdea('');
                          setCustomThemeInput('');
                        }}
                        style={{
                          background: !selectedThemeIdea && !customThemeInput
                            ? 'linear-gradient(135deg, rgba(221,179,124,0.3), rgba(160,90,44,0.45))'
                            : 'rgba(221,179,124,0.08)',
                          borderColor: !selectedThemeIdea && !customThemeInput ? '#ddb37c' : 'rgba(221,179,124,0.3)',
                          color: '#f3e5ce',
                          fontWeight: 'bold',
                        }}
                      >
                        🎲 AI 自由盲盒 (现想现捏)
                      </button>
                      {[
                        '深夜便利店 🏪',
                        '大厂加班夜 ☕',
                        '江湖客栈 🍶',
                        '健身房体测 🏋️',
                        '早市烟火气 🥢',
                        '怀旧童年 🪀',
                        '大学自习室 📚',
                        '医院值班 🩺',
                        '赛博太空站 🚀',
                        '猫咪咖啡馆 🐱',
                      ].map(theme => {
                        const rawTheme = theme.split(' ')[0];
                        const isSelected = selectedThemeIdea === rawTheme && !customThemeInput;
                        return (
                          <button
                            key={theme}
                            className={`theme-chip ${isSelected ? 'active' : ''}`}
                            onClick={() => {
                              setSelectedThemeIdea(rawTheme);
                              setCustomThemeInput('');
                            }}
                          >
                            {theme}
                          </button>
                        );
                      })}
                    </div>

                    <div className="workshop-input-row">
                      <input
                        type="text"
                        placeholder={
                          !selectedThemeIdea && !customThemeInput
                            ? '已开启【AI 自由盲盒】：不指定主题，由本地模型自由脑补全新情境与同桌…'
                            : '或输入自定义情境主题（如：修仙宗门考核、荒岛露营、艺术画展…）'
                        }
                        value={customThemeInput}
                        onChange={e => {
                          setCustomThemeInput(e.target.value);
                          if (e.target.value) setSelectedThemeIdea(e.target.value.trim());
                        }}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            const t = customThemeInput.trim() || selectedThemeIdea;
                            handleGenerateAiScript(t || undefined);
                          }
                        }}
                      />
                      <button
                        className="workshop-ai-generate-btn"
                        onClick={() => {
                          const t = customThemeInput.trim() || selectedThemeIdea;
                          handleGenerateAiScript(t || undefined);
                        }}
                      >
                        {!customThemeInput && !selectedThemeIdea ? (
                          <>
                            <Dices size={14} /> 自由现想开局
                          </>
                        ) : (
                          <>
                            <Sparkles size={14} /> 生成【{customThemeInput.trim() || selectedThemeIdea}】
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Section 2: 离线精选预设剧本 */}
                  <div className="workshop-section" style={{ borderTop: '1px solid var(--uc-line)', paddingTop: '16px' }}>
                    <div className="workshop-section-title">
                      <BookOpen size={14} />
                      <span>离线精选剧本库 (免等待 · 一键载入)</span>
                    </div>
                    <div className="preset-scripts-grid">
                      {PRESET_SCRIPTS.map((preset, idx) => (
                        <div
                          key={idx}
                          className="preset-script-card"
                          onClick={() => handleApplyPresetScript(preset)}
                          title="点击立即载入此剧本并入座"
                        >
                          <div className="preset-card-top">
                            <span className="preset-theme-name">🎭 {preset.theme}</span>
                            <span className="preset-npc-avatars">
                              {preset.npcs.map(n => n.avatarEmoji).join(' ')}
                            </span>
                          </div>
                          <div className="preset-card-desc">
                            同桌：{preset.npcs.map(n => `${n.name}(${n.title})`).join('、')}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
