import type { SeatPlayer, SpeechEntry, UndercoverState, VoteDetail, RoundVoteRecord } from './types';

export const WORD_PAIRS: [string, string][] = [
  ['螺蛳粉', '臭豆腐'],
  ['麦当劳', '肯德基'],
  ['微信', 'QQ'],
  ['加班', '摸鱼'],
  ['秋裤', '毛裤'],
  ['生化危机', '植物大战僵尸'],
  ['奥特曼', '铠甲勇士'],
  ['咖啡', '奶茶'],
  ['可乐', '雪碧'],
  ['吉他', '尤克里里'],
  ['辣椒', '芥末'],
  ['自行车', '电动车'],
  ['番茄酱', '甜辣酱'],
  ['口红', '唇膏'],
  ['牛肉干', '猪肉脯'],
  ['小黄鸭', '唐老鸭'],
  ['蜘蛛侠', '蝙蝠侠'],
  ['包子', '饺子'],
  ['羽毛球', '网球'],
  ['风扇', '空调'],
  ['眉毛', '睫毛'],
  ['西瓜', '哈密瓜'],
  ['洗发水', '沐浴露'],
  ['火锅', '麻辣烫'],
  ['太阳镜', '近视镜'],
  ['耳机', '音响'],
  ['铅笔', '自动铅笔'],
  ['台灯', '手电筒'],
  ['雨伞', '雨衣'],
];

export const AI_SEATS_CONFIG = [
  {
    seatNumber: 1,
    name: '小林',
    title: '理性分析派',
    avatarEmoji: '🧐',
    personality: '说话客观平实，大白话，习惯从日常物理特征、用途或购买场景切入，不扯空话',
  },
  {
    seatNumber: 2,
    name: '阿杰',
    title: '直率爽朗',
    avatarEmoji: '🧢',
    personality: '直来直去，大白话，接地气，喜欢聊大家平时的聚会、休闲或吃喝体验，语调自然轻松',
  },
  // Seat 3 is Real Player
  {
    seatNumber: 4,
    name: '老王',
    title: '生活经验丰富',
    avatarEmoji: '🍵',
    personality: '沉稳务实，说话大白话，擅长结合过日子、家里厨房或柴米油盐的生活常识来描述',
  },
  {
    seatNumber: 5,
    name: '萌萌',
    title: '生活随和流',
    avatarEmoji: '🍓',
    personality: '口语化自然，喜欢聊气味、颜色或跟朋友逛街吃喝的第一反应，随和不做作',
  },
];

export function initUndercoverGame(customPair?: [string, string]): UndercoverState {
  const pair = customPair || WORD_PAIRS[Math.floor(Math.random() * WORD_PAIRS.length)];
  const isSwapped = Math.random() < 0.5;
  const civilianWord = isSwapped ? pair[1] : pair[0];
  const undercoverWord = isSwapped ? pair[0] : pair[1];

  // Randomly assign 1 undercover among seats 1..5
  const undercoverSeat = Math.floor(Math.random() * 5) + 1;

  const players: SeatPlayer[] = [
    {
      ...AI_SEATS_CONFIG[0],
      isAI: true,
      role: undercoverSeat === 1 ? 'undercover' : 'civilian',
      word: undercoverSeat === 1 ? undercoverWord : civilianWord,
      isEliminated: false,
      votesReceived: 0,
    },
    {
      ...AI_SEATS_CONFIG[1],
      isAI: true,
      role: undercoverSeat === 2 ? 'undercover' : 'civilian',
      word: undercoverSeat === 2 ? undercoverWord : civilianWord,
      isEliminated: false,
      votesReceived: 0,
    },
    {
      seatNumber: 3,
      name: '阿华',
      title: '神探当事人',
      avatarEmoji: '🕵️',
      isAI: false,
      role: undercoverSeat === 3 ? 'undercover' : 'civilian',
      word: undercoverSeat === 3 ? undercoverWord : civilianWord,
      isEliminated: false,
      votesReceived: 0,
      personality: '足智多谋的推理核心',
    },
    {
      ...AI_SEATS_CONFIG[2],
      isAI: true,
      role: undercoverSeat === 4 ? 'undercover' : 'civilian',
      word: undercoverSeat === 4 ? undercoverWord : civilianWord,
      isEliminated: false,
      votesReceived: 0,
    },
    {
      ...AI_SEATS_CONFIG[3],
      isAI: true,
      role: undercoverSeat === 5 ? 'undercover' : 'civilian',
      word: undercoverSeat === 5 ? undercoverWord : civilianWord,
      isEliminated: false,
      votesReceived: 0,
    },
  ];

  return {
    round: 1,
    wordPair: pair,
    players,
    currentSpeakerIndex: 0,
    speeches: [],
    phase: 'ready',
    revealedRole: false,
    voteHistory: [],
  };
}

// Format complete game history into human-readable prompt
export function formatGameHistoryPrompt(state: UndercoverState): string {
  if (!state.speeches.length && (!state.voteHistory || !state.voteHistory.length)) {
    return '【对局进度】：目前是第 1 轮初始阶段，场上暂无任何历史发言。';
  }

  const lines: string[] = [];
  const maxRound = state.round;

  for (let r = 1; r < maxRound; r++) {
    const roundSpeeches = state.speeches.filter(s => (s.round ?? 1) === r);
    if (roundSpeeches.length) {
      lines.push(`【第 ${r} 轮全场发言】：`);
      for (const s of roundSpeeches) {
        lines.push(`  - ${s.speakerName}（${s.seatNumber}号位）：“${s.text}”`);
      }
    }
    const voteRecord = state.voteHistory?.find(v => v.round === r);
    if (voteRecord) {
      lines.push(`【第 ${r} 轮投票指控与出局】：`);
      for (const v of voteRecord.votes) {
        lines.push(`  - ${v.voterName} 投给了 ${v.targetName}（理由：“${v.reason}”）`);
      }
      lines.push(`  ➔ 结果：【${voteRecord.eliminatedName}】得票最高被淘汰，揭晓身份为：【${voteRecord.eliminatedRole === 'undercover' ? '卧底' : '平民'}】！`);
    }
  }

  const currentRoundSpeeches = state.speeches.filter(s => (s.round ?? 1) === maxRound);
  if (currentRoundSpeeches.length) {
    lines.push(`【当前第 ${maxRound} 轮已发言记录】：`);
    for (const s of currentRoundSpeeches) {
      lines.push(`  - ${s.speakerName}（${s.seatNumber}号位）：“${s.text}”`);
    }
  }

  return lines.join('\n');
}

export function resolveVoting(
  state: UndercoverState,
  votesInput: Record<number, number> | VoteDetail[]
): {
  nextState: UndercoverState;
  eliminatedPlayer: SeatPlayer;
  gameOver: boolean;
  winner?: 'civilians' | 'undercover';
  voteDetails: VoteDetail[];
} {
  let voteDetails: VoteDetail[] = [];

  if (Array.isArray(votesInput)) {
    voteDetails = votesInput;
  } else {
    // Legacy/compatibility map
    voteDetails = Object.entries(votesInput).map(([voterSeatStr, targetSeat]) => {
      const voterSeat = Number(voterSeatStr);
      const voter = state.players.find(p => p.seatNumber === voterSeat);
      const target = state.players.find(p => p.seatNumber === targetSeat);
      return {
        voterSeat,
        voterName: voter?.name || `${voterSeat}号`,
        targetSeat,
        targetName: target?.name || `${targetSeat}号`,
        reason: '直觉判断最可疑',
      };
    });
  }

  // Tally votes
  const voteCounts: Record<number, number> = {};
  for (const v of voteDetails) {
    voteCounts[v.targetSeat] = (voteCounts[v.targetSeat] || 0) + 1;
  }

  let highestVotes = -1;
  let eliminatedSeat = -1;

  for (const p of state.players) {
    if (p.isEliminated) continue;
    const count = voteCounts[p.seatNumber] || 0;
    if (count > highestVotes) {
      highestVotes = count;
      eliminatedSeat = p.seatNumber;
    }
  }

  const updatedPlayers = state.players.map(p => {
    if (p.seatNumber === eliminatedSeat) {
      return { ...p, isEliminated: true, votesReceived: highestVotes };
    }
    return { ...p, votesReceived: voteCounts[p.seatNumber] || 0 };
  });

  const eliminated = updatedPlayers.find(p => p.seatNumber === eliminatedSeat)!;
  const alivePlayers = updatedPlayers.filter(p => !p.isEliminated);
  const aliveUndercover = alivePlayers.find(p => p.role === 'undercover');

  let gameOver = false;
  let winner: 'civilians' | 'undercover' | undefined;

  if (!aliveUndercover) {
    // Undercover was eliminated!
    gameOver = true;
    winner = 'civilians';
  } else if (alivePlayers.length <= 2) {
    // Only 2 players remain and undercover is alive! Undercover wins!
    gameOver = true;
    winner = 'undercover';
  }

  const roundVoteRecord: RoundVoteRecord = {
    round: state.round,
    votes: voteDetails,
    eliminatedSeat: eliminated.seatNumber,
    eliminatedName: eliminated.name,
    eliminatedRole: eliminated.role,
  };

  const nextVoteHistory = [...(state.voteHistory || []), roundVoteRecord];

  return {
    nextState: {
      ...state,
      players: updatedPlayers,
      round: state.round + 1,
      phase: 'vote_reveal',
      currentSpeakerIndex: 0,
      speeches: state.speeches, // IMPORTANT: PRESERVE ALL SPEECHES! NEVER WIPE!
      winner,
      lastEliminated: eliminated,
      roundVotes: voteDetails,
      voteHistory: nextVoteHistory,
    },
    eliminatedPlayer: eliminated,
    gameOver,
    winner,
    voteDetails,
  };
}

export interface ParseThoughtOptions {
  secretWord?: string;
  wordPair?: [string, string];
  forbiddenWords?: string[];
}

// 从大模型返回结果中剥离思考链与公开发言
export function parseThoughtAndOutput(
  raw: string,
  options?: ParseThoughtOptions
): { thought?: string; output: string } {
  let thought: string | undefined;
  let output = raw.trim();

  // 1. 标准标签匹配：Gemma 4 原生信道标记、标准 <thought> 或 <think>
  const gemmaChannelMatch = raw.match(/<\|channel>thought\s*([\s\S]*?)<channel\|>/i);
  const thoughtMatch = raw.match(/<thought>([\s\S]*?)<\/thought>/i);
  const thinkMatch = raw.match(/<think>([\s\S]*?)<\/think>/i);

  if (gemmaChannelMatch) {
    thought = gemmaChannelMatch[1].trim();
    output = raw.replace(/<\|channel>thought\s*[\s\S]*?<channel\|>/gi, '').trim();
  } else if (thoughtMatch) {
    thought = thoughtMatch[1].trim();
    output = raw.replace(/<thought>[\s\S]*?<\/thought>/gi, '').trim();
  } else if (thinkMatch) {
    thought = thinkMatch[1].trim();
    output = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  } else if (raw.includes('<|channel>thought')) {
    // 未闭合 Gemma 原生信道
    const parts = raw.split(/<\|channel>thought\s*/i);
    thought = parts[1]?.trim();
    output = parts[0]?.trim() || '';
  } else if (raw.includes('<thought>')) {
    // 未闭合 <thought>
    const parts = raw.split(/<thought>/i);
    thought = parts[1]?.trim();
    output = parts[0]?.trim() || '';
  } else if (raw.includes('<think>')) {
    // 未闭合 <think>
    const parts = raw.split(/<think>/i);
    thought = parts[1]?.trim();
    output = parts[0]?.trim() || '';
  } else {
    // 2. 兼容中文括号或前缀标记：【思考】...【发言】... 或 思考：... 发言：...
    const labelMatch = raw.match(/(?:【思考(?:过程)?】|\[思考(?:过程)?\]|(?:内心)?(?:思考|独白|推演)[：:])([\s\S]*?)(?:【(?:发言|台词|结论)】|\[(?:发言|台词|结论)\]|(?:公开发言|发言|台词|结论)[：:])([\s\S]*)/i);
    if (labelMatch) {
      thought = labelMatch[1].trim();
      output = labelMatch[2].trim();
    } else {
      // 检查是否有孤立的闭合标记（例如模型直接输出了内容并以 </thought> 结尾）
      const orphanClose = raw.match(/([\s\S]*?)(?:<\/thought>|<channel\|>|<\/think>)([\s\S]*)/i);
      if (orphanClose) {
        if (orphanClose[2]?.trim()) {
          thought = orphanClose[1].trim();
          output = orphanClose[2].trim();
        } else {
          // 如果闭合标记在末尾，且前半部分包含了台词，暂置 thought
          thought = orphanClose[1].trim();
          output = '';
        }
      }
    }
  }

  // 3. 彻底清理台词中残留的所有思考标签及前缀（包含单独多出的 </thought>、<channel|> 等）
  output = output
    .replace(/<\/?(?:thought|think|channel)[^>]*>/gi, '')
    .replace(/<\|channel>[^>\n]*|<channel\|>/gi, '')
    .replace(/^(?:公开发言|发言|台词|结论)[：:]\s*/i, '')
    .replace(/\*\*/g, '')
    .trim()
    .replace(/^["“”'‘’]|["“”'‘’]$/g, '')
    .trim();

  // 4. 容错兜底：仅当 output 为空但 thought 存在时，才从 thought 中智能反向提取台词
  if (!output && thought) {
    // 构建违禁词清单（包含秘密词和词对）
    const forbidden = new Set<string>();
    if (options?.secretWord) forbidden.add(options.secretWord.toLowerCase().trim());
    if (options?.wordPair) {
      if (options.wordPair[0]) forbidden.add(options.wordPair[0].toLowerCase().trim());
      if (options.wordPair[1]) forbidden.add(options.wordPair[1].toLowerCase().trim());
    }
    if (options?.forbiddenWords) {
      for (const w of options.forbiddenWords) {
        if (w) forbidden.add(w.toLowerCase().trim());
      }
    }

    const isForbidden = (cand: string): boolean => {
      const lower = cand.toLowerCase().trim();
      for (const f of forbidden) {
        if (f && (lower === f || lower.includes(f))) return true;
      }
      return false;
    };

    // 4.1 优先反向提取 thought 末尾的意向发言标记（从后往前）
    const explicitIntentMatches = Array.from(
      thought.matchAll(/(?:最终决定|台词|公开发言|发言|最终台词|决定说|我就说|我说过|我说|可以说|尝试说|说这句|结论|一句话)[：:\s]*[“"「]?([^”"「\n]{2,80})[”"」]?/gi)
    );
    for (let i = explicitIntentMatches.length - 1; i >= 0; i--) {
      const cand = explicitIntentMatches[i][1]?.trim();
      if (cand && !isForbidden(cand)) {
        output = cand;
        break;
      }
    }

    // 4.2 优先反向扫描 thought 中出现的对话引号（“...” 或 「...」）
    if (!output) {
      const chineseQuotes: string[] = [];
      const cQuoteRegex = /(?:“([^”]{2,80})”|「([^」]{2,80})」)/g;
      let m: RegExpExecArray | null;
      while ((m = cQuoteRegex.exec(thought)) !== null) {
        const text = m[1] || m[2];
        if (text) chineseQuotes.push(text.trim());
      }
      for (let i = chineseQuotes.length - 1; i >= 0; i--) {
        const cand = chineseQuotes[i];
        if (cand && !isForbidden(cand)) {
          output = cand;
          break;
        }
      }
    }

    // 4.3 若无对话引号，再反向扫描英文直引号内容（"..."）
    if (!output) {
      const asciiQuotes: string[] = [];
      const aQuoteRegex = /"([^"]{2,80})"/g;
      let m: RegExpExecArray | null;
      while ((m = aQuoteRegex.exec(thought)) !== null) {
        if (m[1]) asciiQuotes.push(m[1].trim());
      }
      for (let i = asciiQuotes.length - 1; i >= 0; i--) {
        const cand = asciiQuotes[i];
        if (cand && !isForbidden(cand)) {
          output = cand;
          break;
        }
      }
    }

    // 4.3 若无引号，截取 thought 倒数句子中不含秘密词的内容
    if (!output) {
      const sentences = thought
        .split(/[。\n！？!\r]/)
        .map(s => s.trim().replace(/^[*#\-\s"“”'‘’]+|[*#\-\s"“”'‘’]+$/g, ''))
        .filter(s => s.length >= 2 && s.length <= 60);
      for (let i = sentences.length - 1; i >= 0; i--) {
        if (!isForbidden(sentences[i])) {
          output = sentences[i];
          break;
        }
      }
    }

    // 4.4 最终直接取 thought 最后一句话的原声，绝不替换为任何死板预设模板
    if (!output) {
      const fallbackSentences = thought
        .split(/[。\n！？!\r]/)
        .map(s => s.trim().replace(/^[*#\-\s"“”'‘’]+|[*#\-\s"“”'‘’]+$/g, ''))
        .filter(Boolean);
      output = fallbackSentences.at(-1) || thought.slice(-40).trim();
    }

    output = output
      .replace(/<\/?(?:thought|think|channel)[^>]*>/gi, '')
      .replace(/<\|channel>[^>\n]*|<channel\|>/gi, '')
      .replace(/^(?:公开发言|发言|台词|结论)[：:]\s*/i, '')
      .replace(/\*\*/g, '')
      .trim()
      .replace(/^["“”'‘’]|["“”'‘’]$/g, '')
      .trim();
  }

  return { thought, output: output.trim() };
}

// 流式生成过程中的思考与台词动态解耦：思考阶段绝对不向公开发言气泡泄露任何文字
export function extractStreamedThoughtAndSpeech(tok: string): { thinking: string; speech: string } {
  // 匹配思考起始标记
  const openMatch = tok.match(/(?:<thought>|<\|channel>thought\s*|<think>|【思考(?:过程)?】|\[思考(?:过程)?\])/i);
  // 匹配思考闭合标记
  const closeMatch = tok.match(/(?:<\/thought>|<channel\|>|<\/think>|【(?:发言|台词|结论)】|\[(?:发言|台词|结论)\])/i);

  if (openMatch) {
    const openIdx = openMatch.index! + openMatch[0].length;
    if (closeMatch && closeMatch.index! >= openMatch.index!) {
      // 思考已闭合：提取完整思考，并从闭合后提取公开发言
      const thinking = tok.slice(openIdx, closeMatch.index).trim();
      const afterClose = tok.slice(closeMatch.index! + closeMatch[0].length);
      const speech = afterClose
        .replace(/<\/?(?:thought|think|channel)[^>]*>/gi, '')
        .replace(/<\|channel>[^>\n]*|<channel\|>/gi, '')
        .replace(/^(?:公开发言|发言|台词|结论)[：:]\s*/i, '')
        .replace(/\*\*/g, '')
        .trim();
      return { thinking, speech };
    } else {
      // 思考尚未闭合：处于思考流式推演中，公开发言保持为空字符串
      const thinking = tok.slice(openIdx).trim();
      return { thinking, speech: '' };
    }
  }

  // 若无开标签但有孤立闭合标签（如 "思考中 </thought> 正式台词"）
  if (closeMatch) {
    const thinking = tok.slice(0, closeMatch.index).trim();
    const speech = tok.slice(closeMatch.index! + closeMatch[0].length)
      .replace(/<\/?(?:thought|think|channel)[^>]*>/gi, '')
      .replace(/<\|channel>[^>\n]*|<channel\|>/gi, '')
      .replace(/^(?:公开发言|发言|台词|结论)[：:]\s*/i, '')
      .replace(/\*\*/g, '')
      .trim();
    return { thinking, speech };
  }

  // 完全没有检测到思考标记：清理潜在标签后输出
  const clean = tok
    .replace(/<\/?(?:thought|think|channel)[^>]*>/gi, '')
    .replace(/<\|channel>[^>\n]*|<channel\|>/gi, '')
    .replace(/^(?:公开发言|发言|台词|结论)[：:]\s*/i, '')
    .replace(/\*\*/g, '')
    .trim();
  return { thinking: '', speech: clean };
}
