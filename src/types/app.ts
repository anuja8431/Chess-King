export interface UserProfile {
  id: string;
  username: string;
  email: string;
  avatarId: string;
  bio: string;
  level: number;
  xp: number;
  points: number;
  coins: number;
  streakDays: number;
  lastDailyClaim: string | null;
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  checkmates: number;
  tournamentWins: number;
  activeBoardTheme: string;
  activePieceStyle: string;
  referralCode: string;
  createdAt: number;
  rank: number;
  ownedBoards: string[];
  ownedPieces: string[];
  achievements: Array<{ id: string; unlockedAt: number }>;
  dailyChallenge: {
    dateKey: string;
    completedMatches: number;
    wins: number;
    rewardedMatches: number;
    claimed: boolean;
    canClaimDailyReward: boolean;
  };
}

export interface RoomPlayer {
  id: string;
  username: string;
  avatarId: string;
  level: number;
  points: number;
}

export interface RoomChatMessage {
  id: string;
  userId: string;
  username: string;
  message: string;
  createdAt: number;
}

export interface OnlineRoom {
  code: string;
  status: 'waiting' | 'ready' | 'playing' | 'finished';
  hostColor: 'w' | 'b';
  timeMinutes: number;
  incrementSeconds: number;
  fen: string;
  pgn: string;
  turn: 'w' | 'b';
  whiteTimeMs: number;
  blackTimeMs: number;
  drawOfferBy: string | null;
  winner: 'white' | 'black' | 'draw' | null;
  resultReason: string | null;
  tournamentMatchId: string | null;
  onlineUserIds: string[];
  host: RoomPlayer | null;
  guest: RoomPlayer | null;
  messages: RoomChatMessage[];
}

export interface TournamentSummary {
  id: string;
  code: string;
  name: string;
  creatorId: string;
  format: 'knockout' | 'round_robin';
  maxPlayers: number;
  participantCount: number;
  entryFee: number;
  startTime: string;
  timeMinutes: number;
  incrementSeconds: number;
  status: 'open' | 'active' | 'completed';
  winnerId: string | null;
  winnerName: string | null;
  prizePool: number;
  createdAt: number;
}

export interface TournamentDetail extends Omit<TournamentSummary, 'participantCount'> {
  participants: Array<{
    userId: string;
    username: string;
    avatarId: string;
    seed: number;
    points: number;
    wins: number;
    draws: number;
    losses: number;
    eliminated: boolean;
  }>;
  matches: Array<{
    id: string;
    round: number;
    matchIndex: number;
    whiteUserId: string | null;
    blackUserId: string | null;
    whiteName: string | null;
    blackName: string | null;
    roomCode: string | null;
    winnerId: string | null;
    isDraw: boolean;
    status: 'pending' | 'playing' | 'finished';
  }>;
}

export interface MatchRecord {
  id: string;
  mode: string;
  whiteUserId: string | null;
  blackUserId: string | null;
  whiteName: string;
  blackName: string;
  winner: 'white' | 'black' | 'draw';
  resultReason: string;
  pgn: string;
  finalFen: string;
  movesCount: number;
  timeControlLabel: string;
  coinsAwarded: number;
  roomCode: string | null;
  tournamentId: string | null;
  createdAt: number;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  linkRoute: string | null;
  read: boolean;
  createdAt: number;
}

export interface LeaderboardEntry {
  rank: number;
  id: string;
  username: string;
  avatarId: string;
  level: number;
  points: number;
  wins: number;
  gamesPlayed: number;
}

export interface FriendItem {
  id: string;
  username: string;
  avatarId: string;
  level: number;
  points: number;
  wins: number;
}

export type ScreenName =
  | 'splash'
  | 'auth'
  | 'dashboard'
  | 'ai_setup'
  | 'game_ai'
  | 'game_local'
  | 'online_hub'
  | 'create_room'
  | 'join_room'
  | 'game_online'
  | 'tournaments'
  | 'create_tournament'
  | 'tournament_detail'
  | 'daily_rewards'
  | 'store'
  | 'customization'
  | 'profile'
  | 'leaderboard'
  | 'history'
  | 'settings';
