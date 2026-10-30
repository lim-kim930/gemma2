import type { BattleState, Boss, BossIntent, CraftCard } from './types';
import { STARTER_DECK } from './recipes';

export const BOSS_STAGES: Boss[] = [
  {
    id: 'boss_cow',
    name: '被裁员的赛博牛马',
    title: '第一层 · 离职补偿守门人',
    emoji: '🐴🤖',
    maxHp: 55,
    hp: 55,
    shield: 0,
    vulnerableTurns: 0,
    burnStacks: 0,
    poisonStacks: 0,
    patternIndex: 0,
    intent: {
      type: 'attack',
      value: 8,
      description: '甩锅飞踢 · 造成 8 点物理伤害',
      emoji: '⚔️',
    },
  },
  {
    id: 'boss_pm',
    name: '画大饼的敏捷PM',
    title: '第二层 · 虚空抓手赋能大师',
    emoji: '👔🥞',
    maxHp: 110,
    hp: 110,
    shield: 0,
    vulnerableTurns: 0,
    burnStacks: 0,
    poisonStacks: 0,
    patternIndex: 0,
    intent: {
      type: 'attack',
      value: 14,
      description: '紧急需求变更 · 造成 14 点伤害',
      emoji: '⚔️',
    },
  },
  {
    id: 'boss_god',
    name: '混沌算力古神 · 404 Entity',
    title: '终极深渊 · 显存溢出吞噬者',
    emoji: '👾🐙',
    maxHp: 180,
    hp: 180,
    shield: 0,
    vulnerableTurns: 0,
    burnStacks: 0,
    poisonStacks: 0,
    patternIndex: 0,
    intent: {
      type: 'heavy_attack',
      value: 22,
      description: '递归死循环 · 造成 22 点毁灭打击',
      emoji: '💥',
    },
  },
];

const BOSS_ACTION_PATTERNS: Record<string, BossIntent[]> = {
  boss_cow: [
    { type: 'attack', value: 8, description: '甩锅飞踢 · 造成 8 点伤害', emoji: '⚔️' },
    { type: 'defend', value: 12, description: '狂饮冰美式 · 获得 12 点护盾', emoji: '🛡️' },
    { type: 'heavy_attack', value: 14, description: '仲裁委传票 · 造成 14 点爆发伤害', emoji: '💥' },
    { type: 'attack', value: 9, description: '连环键盘敲击 · 造成 9 点伤害', emoji: '⚔️' },
  ],
  boss_pm: [
    { type: 'attack', value: 14, description: '紧急需求变更 · 造成 14 点伤害', emoji: '⚔️' },
    { type: 'defend', value: 20, description: '赋能抓手闭环 · 获得 20 点护盾', emoji: '🛡️' },
    { type: 'debuff', value: 10, description: '通宵对齐颗粒度 · 造成 10 伤害并施加疲劳', emoji: '⚠️' },
    { type: 'heavy_attack', value: 24, description: '画出百亿市值大饼 · 造成 24 点重击', emoji: '💥' },
  ],
  boss_god: [
    { type: 'heavy_attack', value: 22, description: '递归死循环 · 造成 22 点毁灭打击', emoji: '💥' },
    { type: 'attack', value: 16, description: '显存溢出蓝屏 · 造成 16 点伤害', emoji: '⚔️' },
    { type: 'defend', value: 30, description: '量化压缩防护罩 · 获得 30 点护盾', emoji: '🛡️' },
    { type: 'heavy_attack', value: 32, description: '降维格式化 · 造成 32 点灭世伤害', emoji: '☄️' },
  ],
};

function shuffle<T>(array: T[]): T[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function initBattle(deck: CraftCard[] = STARTER_DECK, stage = 0, carriedHp = 80): BattleState {
  const bossTemplate = BOSS_STAGES[Math.min(stage, BOSS_STAGES.length - 1)];
  const boss: Boss = {
    ...bossTemplate,
    hp: bossTemplate.maxHp,
    shield: 0,
    vulnerableTurns: 0,
    burnStacks: 0,
    poisonStacks: 0,
    patternIndex: 0,
    intent: BOSS_ACTION_PATTERNS[bossTemplate.id][0],
  };

  const drawPile = shuffle(deck.length > 0 ? deck : STARTER_DECK);
  const hand: CraftCard[] = [];
  const discardPile: CraftCard[] = [];

  // Draw 5 cards
  const initialHandSize = 5;
  for (let i = 0; i < initialHandSize; i++) {
    const card = drawPile.pop();
    if (card) hand.push(card);
  }

  return {
    playerHp: carriedHp,
    playerMaxHp: 80,
    playerShield: 0,
    energy: 3,
    maxEnergy: 3,
    hand,
    drawPile,
    discardPile,
    turn: 1,
    boss,
    stage,
    doubleDamageActive: false,
    status: 'player_turn',
    combatLog: [`对战开始！遭遇了第 ${stage + 1} 阶段首领：${boss.name} (${boss.title})`],
  };
}

export function drawCards(state: BattleState, count: number): BattleState {
  const next = { ...state, hand: [...state.hand], drawPile: [...state.drawPile], discardPile: [...state.discardPile] };
  for (let i = 0; i < count; i++) {
    if (next.drawPile.length === 0) {
      if (next.discardPile.length === 0) break;
      next.drawPile = shuffle(next.discardPile);
      next.discardPile = [];
      next.combatLog.push('🔄 弃牌堆洗入抽牌堆。');
    }
    const card = next.drawPile.pop();
    if (card) next.hand.push(card);
  }
  return next;
}

export function playCard(state: BattleState, cardId: string): { nextState: BattleState; error?: string } {
  if (state.status !== 'player_turn') return { nextState: state, error: '非玩家回合' };

  const cardIndex = state.hand.findIndex(c => c.id === cardId);
  if (cardIndex === -1) return { nextState: state, error: '手牌不存在' };

  const card = state.hand[cardIndex];
  if (card.cost > state.energy) {
    return { nextState: state, error: `能量不足 (需要 ${card.cost}，当前 ${state.energy})` };
  }

  const next: BattleState = {
    ...state,
    energy: state.energy - card.cost,
    hand: state.hand.filter((_, i) => i !== cardIndex),
    discardPile: [...state.discardPile, card],
    boss: { ...state.boss },
    combatLog: [...state.combatLog],
  };

  const logs: string[] = [`你打出了【${card.emoji} ${card.name}】`];

  // 1. Calculate Damage
  if (card.damage || card.effectType === 'leave_1_hp' || card.effectType === 'bargain_slash') {
    let rawDamage = card.damage || 0;
    if (card.effectType === 'bargain_slash') {
      const pct = (card.effectValue || 20) / 100;
      rawDamage = Math.max(10, Math.floor(next.boss.hp * pct));
      logs.push(`🔪 拼多多砍一刀发动！狂砍 Boss 当前生命值 ${Math.floor(pct * 100)}% (${rawDamage} 伤害)！`);
    }

    if (next.doubleDamageActive) {
      rawDamage *= 2;
      next.doubleDamageActive = false;
      logs.push('✨ 双倍伤害加成生效！');
    }

    if (next.boss.vulnerableTurns > 0) {
      rawDamage = Math.floor(rawDamage * 1.5);
      logs.push('⚠️ 敌人处于易伤状态，受到 150% 伤害！');
    }

    let actualDamage = rawDamage;
    if (card.effectType === 'leave_1_hp') {
      // Guaranteed to leave at least 1 HP
      if (next.boss.hp - actualDamage < 1) {
        actualDamage = Math.max(0, next.boss.hp - 1);
        logs.push('🥞 永远差0.01%生效！Boss被留下了坚挺的 1 点血！');
      }
    }

    // Shield absorb
    if (next.boss.shield > 0) {
      const absorbed = Math.min(next.boss.shield, actualDamage);
      next.boss.shield -= absorbed;
      actualDamage -= absorbed;
      logs.push(`🛡️ Boss 护盾吸收了 ${absorbed} 点伤害。`);
    }

    if (actualDamage > 0) {
      next.boss.hp = Math.max(0, next.boss.hp - actualDamage);
      logs.push(`💥 对 Boss 造成了 ${actualDamage} 点直接伤害！(剩余生命: ${next.boss.hp})`);
    }

    if (card.effectType === 'lifesteal') {
      const healed = Math.min(next.playerMaxHp - next.playerHp, Math.floor((actualDamage || rawDamage) / 2));
      if (healed > 0) {
        next.playerHp += healed;
        logs.push(`💖 吸血效果回复了 ${healed} 点生命。`);
      }
    }
  }

  // 2. Shield Gain
  if (card.shield) {
    next.playerShield += card.shield;
    logs.push(`🛡️ 获得了 ${card.shield} 点护盾 (当前护盾: ${next.playerShield})`);
  }

  // 3. Heal
  if (card.heal) {
    const healAmount = Math.min(next.playerMaxHp - next.playerHp, card.heal);
    next.playerHp += healAmount;
    logs.push(`💖 治愈了 ${healAmount} 点生命 (当前生命: ${next.playerHp}/${next.playerMaxHp})`);
  }

  // 4. Special Effects
  if (card.effectType === 'burn') {
    const stacks = card.effectValue || 3;
    next.boss.burnStacks += stacks;
    logs.push(`🔥 给 Boss 附加了 ${stacks} 层灼烧！`);
  } else if (card.effectType === 'poison') {
    const stacks = card.effectValue || 4;
    next.boss.poisonStacks += stacks;
    logs.push(`🍄 给 Boss 附加了 ${stacks} 层剧毒！`);
  } else if (card.effectType === 'vulnerable') {
    const turns = card.effectValue || 2;
    next.boss.vulnerableTurns += turns;
    logs.push(`⚠️ Boss 陷入了 ${turns} 回合易伤状态！`);
  } else if (card.effectType === 'double_damage') {
    next.doubleDamageActive = true;
    logs.push('⚡ 下一次攻击将造成 200% 暴击伤害！');
  } else if (card.effectType === 'draw_card') {
    const drawCount = card.effectValue || 2;
    logs.push(`🎴 抽了 ${drawCount} 张牌！`);
    const afterDraw = drawCards(next, drawCount);
    next.hand = afterDraw.hand;
    next.drawPile = afterDraw.drawPile;
    next.discardPile = afterDraw.discardPile;
  } else if (card.effectType === 'energy_boost') {
    const boost = card.effectValue || 1;
    next.energy += boost;
    logs.push(`⚡ 获得了额外 ${boost} 点能量！`);
  }

  next.combatLog.push(...logs);

  // Victory check
  if (next.boss.hp <= 0) {
    next.status = 'victory';
    next.combatLog.push(`🎉 恭喜击溃了首领【${next.boss.name}】！`);
  }

  return { nextState: next };
}

export function endPlayerTurn(state: BattleState): BattleState {
  if (state.status !== 'player_turn') return state;

  const next: BattleState = {
    ...state,
    status: 'boss_turn',
    boss: { ...state.boss },
    combatLog: [...state.combatLog],
  };

  const logs: string[] = ['--- 轮到敌方行动 ---'];

  // 1. Tick DoT on Boss
  if (next.boss.burnStacks > 0) {
    const burnDmg = next.boss.burnStacks;
    next.boss.hp = Math.max(0, next.boss.hp - burnDmg);
    next.boss.burnStacks = Math.max(0, next.boss.burnStacks - 1);
    logs.push(`🔥 灼烧生效！造成 ${burnDmg} 点伤害 (剩余生命: ${next.boss.hp})`);
  }

  if (next.boss.poisonStacks > 0) {
    const poisonDmg = next.boss.poisonStacks;
    next.boss.hp = Math.max(0, next.boss.hp - poisonDmg);
    next.boss.poisonStacks = Math.max(0, next.boss.poisonStacks - 1);
    logs.push(`🍄 剧毒生效！造成 ${poisonDmg} 点伤害 (剩余生命: ${next.boss.hp})`);
  }

  if (next.boss.vulnerableTurns > 0) {
    next.boss.vulnerableTurns -= 1;
  }

  // Check victory by DoT
  if (next.boss.hp <= 0) {
    next.status = 'victory';
    logs.push(`🎉 首领因持续伤害倒下！获得胜利！`);
    next.combatLog.push(...logs);
    return next;
  }

  // 2. Boss Executes Intent
  const intent = next.boss.intent;
  if (intent.type === 'attack' || intent.type === 'heavy_attack') {
    let incoming = intent.value;
    logs.push(`${next.boss.emoji} ${next.boss.name} 施放了【${intent.description}】！`);
    if (next.playerShield > 0) {
      const absorbed = Math.min(next.playerShield, incoming);
      next.playerShield -= absorbed;
      incoming -= absorbed;
      logs.push(`🛡️ 你的护盾吸收了 ${absorbed} 点伤害。`);
    }
    if (incoming > 0) {
      next.playerHp = Math.max(0, next.playerHp - incoming);
      logs.push(`💔 受到 ${incoming} 点真实伤害！当前生命: ${next.playerHp}/${next.playerMaxHp}`);
    }
  } else if (intent.type === 'defend') {
    next.boss.shield += intent.value;
    logs.push(`${next.boss.emoji} ${next.boss.name} 获得了 ${intent.value} 点护盾。`);
  } else if (intent.type === 'debuff') {
    next.playerHp = Math.max(0, next.playerHp - intent.value);
    logs.push(`⚠️ ${next.boss.name} 施加了疲劳与压力，造成 ${intent.value} 点伤害！`);
  }

  // Check defeat
  if (next.playerHp <= 0) {
    next.status = 'defeat';
    logs.push('💀 你被击败了……再回工坊打造更离谱的神卡吧！');
    next.combatLog.push(...logs);
    return next;
  }

  // 3. Prepare Next Player Turn
  const patterns = BOSS_ACTION_PATTERNS[next.boss.id] || BOSS_ACTION_PATTERNS.boss_cow;
  const nextPatternIndex = (next.boss.patternIndex + 1) % patterns.length;
  next.boss.patternIndex = nextPatternIndex;
  next.boss.intent = patterns[nextPatternIndex];

  // Discard remaining hand
  next.discardPile.push(...next.hand);
  next.hand = [];

  // Reset player shield & energy
  next.playerShield = 0;
  next.energy = next.maxEnergy;
  next.turn += 1;
  next.status = 'player_turn';

  // Draw 5 new cards
  const afterDraw = drawCards(next, 5);
  next.hand = afterDraw.hand;
  next.drawPile = afterDraw.drawPile;
  next.discardPile = afterDraw.discardPile;

  logs.push(`第 ${next.turn} 回合开始，能量与护盾重置，抽了 5 张手牌。`);
  next.combatLog.push(...logs);

  return next;
}
