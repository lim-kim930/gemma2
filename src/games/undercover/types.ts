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
  players: SeatPlayer[];
  currentSpeakerIndex: number;
  speeches: SpeechEntry[];
  phase: 'ready' | 'speaking' | 'player_turn' | 'voting' | 'vote_reveal' | 'game_over';
  winner?: 'civilians' | 'undercover';
  revealedRole: boolean;
  lastEliminated?: SeatPlayer;
  roundVotes?: VoteDetail[];
  voteHistory?: RoundVoteRecord[];
}
