export type ItemCategory = 'antique' | 'cyber' | 'alien' | 'daily';

export interface ItemFlaw {
  id: string;
  label: string;
  xPercent: number; // 0 - 100
  yPercent: number; // 0 - 100
  isDefect: boolean;
  clue: string;
  discovered: boolean;
}

export interface PawnItem {
  id: string;
  name: string;
  category: ItemCategory;
  emoji: string;
  claimedHistory: string;
  realStory: string;
  claimedValue: number;
  realMarketValue: number;
  isScam: boolean;
  flaws: ItemFlaw[];
}

export type CustomerEmotion = 'confident' | 'nervous' | 'angry' | 'delighted' | 'leaving';

export interface Customer {
  id: string;
  name: string;
  title: string;
  avatarEmoji: string;
  emotion: CustomerEmotion;
  item: PawnItem;
  initialAskPrice: number;
  currentAskPrice: number;
  secretBottomLine: number;
  patience: number; // 0 - 100
  guilt: number; // 0 - 100
  personality: string;
  caughtLying: boolean;
}

export interface NegotiationMessage {
  id: string;
  sender: 'player' | 'customer' | 'system';
  text: string;
  thinking?: string;
  emotion?: CustomerEmotion;
  timestamp?: number;
}

export interface PawnShopState {
  day: number;
  maxDays: number;
  cash: number;
  reputation: number;
  inventory: { item: PawnItem; buyPrice: number }[];
  customerIndex: number;
  customersToday: Customer[];
  currentCustomer: Customer | null;
  dialogueHistory: NegotiationMessage[];
  status: 'negotiating' | 'deal_done' | 'customer_left' | 'day_ended';
  todayProfit: number;
}
