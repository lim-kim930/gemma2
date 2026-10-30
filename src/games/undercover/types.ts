export interface AiSeatConfig {
  seatNumber: number;
  name: string;
  title: string;
  avatarEmoji: string;
  personality: string;
  suspectFocus?: string;
}

export interface UndercoverScript {
  theme: string;
  wordPair: [string, string]; // [civilianWord, undercoverWord]
  commonTraits?: string;
  differenceTraits?: string;
  npcs: AiSeatConfig[];
}

export interface SeatPlayer {
  seatNumber: number;
  name: string;
  title: string;
  avatarEmoji: string;
  isAI: boolean;
  role: 'civilian' | 'undercover';
  word: string;
  isEliminated: boolean;
  votesReceived: number;
  personality: string;
  suspectFocus?: string;
}

export interface SpeechEntry {
  seatNumber: number;
  speakerName: string;
  text: string;
  round?: number;
  thinking?: string;
}

export interface VoteDetail {
  voterSeat: number;
  voterName: string;
  targetSeat: number;
  targetName: string;
  reason: string;
  thinking?: string;
}

export interface RoundVoteRecord {
  round: number;
  votes: VoteDetail[];
  eliminatedSeat: number;
  eliminatedName: string;
  eliminatedRole: 'civilian' | 'undercover';
}

export interface UndercoverState {
  round: number;
  wordPair: [string, string]; // [civilianWord, undercoverWord]
  theme?: string;
  players: SeatPlayer[];
  currentSpeakerIndex: number;
  firstSpeakerSeat?: number; // 整局游戏的起始发言锚点座位（第1轮开局随机选定后整局固定；若出局则顺时针顺延）
  speakingOrder?: number[]; // 本轮发言顺位（座位号数组，按固定起始位顺时针环形流转）
  speeches: SpeechEntry[];
  phase: 'ready' | 'speaking' | 'player_turn' | 'voting' | 'vote_reveal' | 'game_over';
  winner?: 'civilians' | 'undercover';
  revealedRole: boolean;
  lastEliminated?: SeatPlayer;
  roundVotes?: VoteDetail[];
  voteHistory?: RoundVoteRecord[];
}
