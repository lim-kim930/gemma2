export type CardEffectType =
  | 'normal'
  | 'burn'
  | 'poison'
  | 'leave_1_hp'
  | 'vulnerable'
  | 'lifesteal'
  | 'double_damage'
  | 'draw_card'
  | 'energy_boost'
  | 'bargain_slash';

export type CardRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface CraftCard {
  id: string;
  name: string;
  emoji: string;
  cost: number;
  type: 'attack' | 'defense' | 'skill';
  damage?: number;
  shield?: number;
  heal?: number;
  effectType: CardEffectType;
  effectValue?: number;
  flavorText: string;
  sourceElements?: [string, string];
  rarity: CardRarity;
}

export interface Ingredient {
  id: string;
  name: string;
  emoji: string;
  category: 'element' | 'weapon' | 'meme' | 'concept';
  description?: string;
}

export type BossIntentType = 'attack' | 'heavy_attack' | 'defend' | 'buff' | 'debuff';

export interface BossIntent {
  type: BossIntentType;
  value: number;
  description: string;
  emoji: string;
}

export interface Boss {
  id: string;
  name: string;
  title: string;
  emoji: string;
  maxHp: number;
  hp: number;
  shield: number;
  vulnerableTurns: number;
  burnStacks: number;
  poisonStacks: number;
  intent: BossIntent;
  patternIndex: number;
}

export interface BattleState {
  playerHp: number;
  playerMaxHp: number;
  playerShield: number;
  energy: number;
  maxEnergy: number;
  hand: CraftCard[];
  drawPile: CraftCard[];
  discardPile: CraftCard[];
  turn: number;
  boss: Boss;
  stage: number;
  doubleDamageActive: boolean;
  status: 'player_turn' | 'boss_turn' | 'victory' | 'defeat';
  combatLog: string[];
}
