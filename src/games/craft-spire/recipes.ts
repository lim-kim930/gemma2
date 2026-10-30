import type { CraftCard, Ingredient, CardEffectType, CardRarity } from './types';

export const INITIAL_INGREDIENTS: Ingredient[] = [
  // 基础元素与武具
  { id: 'ing_sword', name: '生锈的铁剑', emoji: '🗡️', category: 'weapon', description: '虽然生锈但依然能砍人的近战武器' },
  { id: 'ing_shield', name: '小圆盾', emoji: '🛡️', category: 'weapon', description: '提供坚实的防御' },
  { id: 'ing_fire', name: '火球术', emoji: '🔥', category: 'element', description: '经典的烈焰元素魔法' },
  { id: 'ing_water', name: '圣水', emoji: '💧', category: 'element', description: '温润的治愈与净化之水' },
  { id: 'ing_lightning', name: '闪电', emoji: '⚡', category: 'element', description: '狂暴麻痹的电能' },
  { id: 'ing_poison', name: '毒蘑菇', emoji: '🍄', category: 'element', description: '散发着剧毒孢子的菌类' },

  // 网络脑洞与现实梗词条
  { id: 'ing_pie', name: '老板画的饼', emoji: '🥞', category: 'meme', description: '看起来金黄诱人，吃下去全是空气与虚无' },
  { id: 'ing_pdd', name: '拼多多砍一刀', emoji: '🔪', category: 'meme', description: '号称砍掉99.99%，永远差最后0.01分钱' },
  { id: 'ing_fish', name: '摸鱼神功', emoji: '🐟', category: 'meme', description: '在工作狂澜中泰然自若的心法' },
  { id: 'ing_kfc', name: '疯狂星期四', emoji: '🍗', category: 'meme', description: '神秘咒语 V我50 即可召唤炸鸡' },
  { id: 'ing_muyu', name: '赛博木鱼', emoji: '🪵', category: 'meme', description: '敲一下功德+1，离成佛更近一步' },
  { id: 'ing_coffee', name: '冰美式', emoji: '☕', category: 'meme', description: '社畜续命水，苦涩却令人清醒' },
  { id: 'ing_bald', name: '脱发危机', emoji: '👴', category: 'concept', description: '地中海发型是终极强者的唯一证明' },
  { id: 'ing_bug', name: '未解Bug', emoji: '🐛', category: 'concept', description: '不仅解决不了，还衍生出了新的3个Bug' },
  { id: 'ing_quantum', name: '量子力学', emoji: '⚛️', category: 'concept', description: '遇事不决，量子力学' },
];

export const STARTER_DECK: CraftCard[] = [
  {
    id: 'card_strike_1',
    name: '生锈斩击',
    emoji: '🗡️💥',
    cost: 1,
    type: 'attack',
    damage: 6,
    effectType: 'normal',
    flavorText: '虽然剑柄脱落，但剑刃依然锋利。',
    rarity: 'common',
  },
  {
    id: 'card_strike_2',
    name: '生锈斩击',
    emoji: '🗡️💥',
    cost: 1,
    type: 'attack',
    damage: 6,
    effectType: 'normal',
    flavorText: '朴素的近战攻击。',
    rarity: 'common',
  },
  {
    id: 'card_defend_1',
    name: '圆木举盾',
    emoji: '🛡️🪵',
    cost: 1,
    type: 'defense',
    shield: 5,
    effectType: 'normal',
    flavorText: '举起盾牌挡住正面袭击。',
    rarity: 'common',
  },
  {
    id: 'card_defend_2',
    name: '圆木举盾',
    emoji: '🛡️🪵',
    cost: 1,
    type: 'defense',
    shield: 5,
    effectType: 'normal',
    flavorText: '只要盾不破，人就不会倒。',
    rarity: 'common',
  },
  {
    id: 'card_starter_flame',
    name: '火苗术',
    emoji: '🔥✨',
    cost: 1,
    type: 'attack',
    damage: 4,
    effectType: 'burn',
    effectValue: 2,
    flavorText: '点燃敌人，造成持续燃烧伤害。',
    rarity: 'common',
  },
];

// 经典固定食谱组合表
const PREBAKED_RECIPES: Record<string, Partial<CraftCard>> = {
  '生锈的铁剑+老板画的饼': {
    name: '永远差0.01%的烈焰斩',
    emoji: '🗡️🔥📉',
    cost: 2,
    type: 'attack',
    damage: 28,
    effectType: 'leave_1_hp',
    flavorText: '伤害极高，但永远无法直接砍死敌人，必定给对方留1点血并召唤一个摸鱼帮手。',
    rarity: 'legendary',
  },
  '火球术+拼多多砍一刀': {
    name: '拼夕夕灭世火劫',
    emoji: '🔥🔪💰',
    cost: 2,
    type: 'attack',
    damage: 18,
    effectType: 'bargain_slash',
    effectValue: 20,
    flavorText: '召唤全家族微信群助战！直接砍掉敌人当前生命值的20%！',
    rarity: 'epic',
  },
  '摸鱼神功+赛博木鱼': {
    name: '赛博功德无量钟',
    emoji: '🐟🪵✨',
    cost: 1,
    type: 'defense',
    shield: 16,
    heal: 4,
    effectType: 'energy_boost',
    effectValue: 1,
    flavorText: '边摸鱼边敲木鱼，功德暴涨！获得大量护盾并回复1点能量。',
    rarity: 'epic',
  },
  '生锈的铁剑+疯狂星期四': {
    name: 'V我50黄金脆皮剑',
    emoji: '🗡️🍗🍟',
    cost: 1,
    type: 'attack',
    damage: 12,
    heal: 5,
    effectType: 'lifesteal',
    flavorText: '用金黄酥脆的鸡骨剑刺击敌人，美味四溢并按伤害吸取生命。',
    rarity: 'rare',
  },
  '未解Bug+脱发危机': {
    name: '程序员的祖传死循环',
    emoji: '🐛👴💻',
    cost: 3,
    type: 'attack',
    damage: 32,
    effectType: 'vulnerable',
    effectValue: 3,
    flavorText: '以三千烦恼丝为代价祭出终极特性，使敌人陷入3回合重度易伤状态！',
    rarity: 'legendary',
  },
  '小圆盾+老板画的饼': {
    name: '年终期权虚空盾',
    emoji: '🛡️🥞☁️',
    cost: 1,
    type: 'defense',
    shield: 20,
    effectType: 'leave_1_hp',
    flavorText: '以三年后的上市承诺化为虚空盾墙，抵御大量伤害，但回合结束时自己会叹气。',
    rarity: 'rare',
  },
  '冰美式+摸鱼神功': {
    name: '带薪拉闸神仙步',
    emoji: '☕🐟💨',
    cost: 0,
    type: 'skill',
    shield: 8,
    effectType: 'draw_card',
    effectValue: 2,
    flavorText: '端着咖啡在工位与洗手间之间漫游，抽2张牌并恢复理智。',
    rarity: 'rare',
  },
  '量子力学+闪电': {
    name: '薛定谔的雷暴斩',
    emoji: '⚛️⚡🎲',
    cost: 1,
    type: 'attack',
    damage: 15,
    effectType: 'double_damage',
    flavorText: '在观察之前，这记雷击处于既命中又暴击的叠加态！下一击伤害翻倍。',
    rarity: 'epic',
  },
  '圣水+毒蘑菇': {
    name: '以毒攻毒神圣孢子',
    emoji: '💧🍄☠️',
    cost: 1,
    type: 'skill',
    heal: 6,
    effectType: 'poison',
    effectValue: 5,
    flavorText: '神圣净化与致命菌毒的奇妙平衡，治疗自己同时给敌人叠5层剧毒！',
    rarity: 'rare',
  },
};

export function offlineSynthesizeCard(elemA: string, elemB: string): CraftCard {
  // Check direct pair or reverse pair
  const key1 = `${elemA}+${elemB}`;
  const key2 = `${elemB}+${elemA}`;
  const prebaked = PREBAKED_RECIPES[key1] || PREBAKED_RECIPES[key2];

  if (prebaked) {
    return {
      id: `card_craft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: prebaked.name || '合成之卡',
      emoji: prebaked.emoji || '✨🎴',
      cost: prebaked.cost ?? 1,
      type: prebaked.type || 'attack',
      damage: prebaked.damage,
      shield: prebaked.shield,
      heal: prebaked.heal,
      effectType: prebaked.effectType || 'normal',
      effectValue: prebaked.effectValue,
      flavorText: prebaked.flavorText || '神力汇聚而成的新卡。',
      sourceElements: [elemA, elemB],
      rarity: prebaked.rarity || 'rare',
    };
  }

  // Procedural Generator for arbitrary inputs (including custom user inputs)
  const seed = (elemA + elemB).split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const costs = [0, 1, 1, 2, 2, 3];
  const cost = costs[seed % costs.length];

  const types: ('attack' | 'defense' | 'skill')[] = ['attack', 'attack', 'defense', 'skill'];
  const type = types[(seed >> 2) % types.length];

  const effects: CardEffectType[] = [
    'normal',
    'burn',
    'poison',
    'vulnerable',
    'lifesteal',
    'draw_card',
    'energy_boost',
  ];
  const effectType = effects[(seed >> 3) % effects.length];

  let damage: number | undefined;
  let shield: number | undefined;
  let heal: number | undefined;
  let effectValue: number | undefined;

  if (type === 'attack') {
    damage = Math.max(5, 7 * cost + (seed % 6));
    if (effectType === 'burn' || effectType === 'poison') effectValue = 2 + (seed % 4);
    if (effectType === 'lifesteal') heal = Math.floor(damage / 2);
  } else if (type === 'defense') {
    shield = Math.max(5, 6 * cost + 5 + (seed % 5));
    if (effectType === 'draw_card') effectValue = 1 + (cost > 1 ? 1 : 0);
  } else {
    shield = 4 * cost + 4;
    damage = 4 * cost + 3;
    if (effectType === 'draw_card') effectValue = 2;
    if (effectType === 'energy_boost') effectValue = 1;
  }

  const emojiCombos = ['💥✨', '🌪️🔮', '⚡🔥', '🧊🛡️', '⚔️💎', '🌀🐉', '💣🏹'];
  const emoji = emojiCombos[seed % emojiCombos.length];

  const rarities: CardRarity[] = ['common', 'rare', 'rare', 'epic', 'legendary'];
  const rarity = rarities[(seed >> 1) % rarities.length];

  const name = `${elemA.slice(0, 3)}·${elemB.slice(-3)}之威`;
  const flavorText = `「当${elemA}邂逅了${elemB}，奇迹诞生于混沌之中。」`;

  return {
    id: `card_craft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    emoji,
    cost,
    type,
    damage,
    shield,
    heal,
    effectType,
    effectValue,
    flavorText,
    sourceElements: [elemA, elemB],
    rarity,
  };
}

export function makeCraftPrompt(elemA: string, elemB: string): { systemPrompt: string; prompt: string } {
  const systemPrompt = `你是一位精通《Infinite Craft》与《杀戮尖塔》的卡牌锻造之神。
玩家把两张卡牌/词条拖入锻造炉，你需要将它们意想不到地融合为一张奇葩而极富创意的战斗卡牌。

请严格仅输出如下 JSON 格式，不要包含任何 markdown 标记、解释或其他文字：
{
  "cardName": "卡牌名（富有幽默感和网梗隐喻，例如：永远差0.01%的烈焰斩）",
  "emoji": "2-3个Emoji（例如：🗡️🔥📉）",
  "cost": 0到3的数字,
  "type": "attack" | "defense" | "skill",
  "damage": 伤害数值（攻击卡时设置，范围 5-30，非攻击卡可留 0 或省略）,
  "shield": 护盾数值（防御卡时设置，范围 5-25，非防御卡可留 0 或省略）,
  "heal": 治疗数值（非治疗留 0 或省略）,
  "effectType": "normal" | "burn" | "poison" | "leave_1_hp" | "vulnerable" | "lifesteal" | "double_damage" | "draw_card" | "energy_boost" | "bargain_slash",
  "effectValue": 特殊效果数值（如留1滴血填1，抽牌填2，中毒填3等）,
  "flavorText": "一段简短爆笑的风味背景说明（例如：伤害极高，但永远无法直接砍死敌人，必定给对方留1点血并召唤一个帮手。）",
  "rarity": "common" | "rare" | "epic" | "legendary"
}`;

  const prompt = `请将以下两种元素融合为新卡牌：
元素一：【${elemA}】
元素二：【${elemB}】

请立即输出对应卡牌的纯 JSON。`;

  return { systemPrompt, prompt };
}

export function parseCraftOutput(output: string, elemA: string, elemB: string): CraftCard {
  try {
    const cleaned = output.replace(/```json/gi, '').replace(/```/g, '').trim();
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace === -1 || lastBrace === -1) {
      throw new Error('未检测到合法 JSON');
    }
    const jsonStr = cleaned.slice(firstBrace, lastBrace + 1);
    const parsed = JSON.parse(jsonStr);

    const validEffects: CardEffectType[] = [
      'normal', 'burn', 'poison', 'leave_1_hp', 'vulnerable',
      'lifesteal', 'double_damage', 'draw_card', 'energy_boost', 'bargain_slash'
    ];
    const effectType: CardEffectType = validEffects.includes(parsed.effectType) ? parsed.effectType : 'normal';

    return {
      id: `card_craft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: String(parsed.cardName || parsed.name || `${elemA}之烈`),
      emoji: String(parsed.emoji || '🎴✨'),
      cost: Math.min(4, Math.max(0, Number(parsed.cost) || 1)),
      type: parsed.type === 'defense' ? 'defense' : parsed.type === 'skill' ? 'skill' : 'attack',
      damage: parsed.damage ? Math.max(0, Number(parsed.damage)) : undefined,
      shield: parsed.shield ? Math.max(0, Number(parsed.shield)) : undefined,
      heal: parsed.heal ? Math.max(0, Number(parsed.heal)) : undefined,
      effectType,
      effectValue: parsed.effectValue ? Number(parsed.effectValue) : undefined,
      flavorText: String(parsed.flavorText || '神明锻造出的不可思议卡牌。'),
      sourceElements: [elemA, elemB],
      rarity: parsed.rarity || 'rare',
    };
  } catch {
    return offlineSynthesizeCard(elemA, elemB);
  }
}
