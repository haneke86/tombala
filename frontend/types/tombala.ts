/**
 * Tombala Game TypeScript Types
 * Created: 2025-12-31
 * Purpose: Type definitions for the Tombala multiplayer game
 */

// ============================================================
// CORE GAME TYPES
// ============================================================

/** Game status values */
export type GameStatus = 'waiting' | 'in_progress' | 'completed' | 'cancelled';

/** Prize types */
export type PrizeType = 'cinko' | 'ikiCinko' | 'tombala';

/** A Tombala card: 3 rows × 9 columns with numbers or null for empty cells */
export type TombalaCard = (number | null)[][];

/** Prize claim result from a player */
export interface PrizeClaim {
  playerId: string;
  timestamp: number;
  row?: number;      // For cinko
  rows?: number[];   // For ikiCinko
}

/** All prizes in a game */
export interface GamePrizes {
  cinko: PrizeClaim | null;
  ikiCinko: PrizeClaim | null;
  tombala: PrizeClaim | null;
}

// ============================================================
// PLAYER TYPES
// ============================================================

/** Player info as seen by the player themselves */
export interface PlayerSelf {
  name: string;
  cards: TombalaCard[];
  marked: number[];
  isHost: boolean;
  joinOrder: number;
  completedRows: number;
}

/** Player info as seen by other players (cards hidden) */
export interface PlayerOther {
  name: string;
  markedCount: number;
  cardCount: number;
  isHost: boolean;
  joinOrder: number;
  completedRows: number;
}

/** Players map in game state */
export interface PlayersMap {
  [cognitoId: string]: PlayerSelf | PlayerOther;
}

// ============================================================
// GAME STATE TYPES
// ============================================================

/** Sanitized game state received from API */
export interface GameState {
  gameCode: string;
  hostId: string;
  status: GameStatus;
  maxPlayers: number;
  cardsPerPlayer: number;
  playerCount: number;
  players: PlayersMap;
  drawnNumbers: number[];
  currentNumber: number | null;
  drawCount: number;
  remainingNumbers: number;
  prizes: GamePrizes;
  createdAt: number;
  startedAt: number | null;
  completedAt: number | null;
}

/** Response from creating a game */
export interface CreateGameResponse {
  success: boolean;
  gameCode: string;
  gameState: GameState;
  myCards: TombalaCard[];
  error?: string;
}

/** Response from joining a game */
export interface JoinGameResponse {
  success: boolean;
  gameState: GameState;
  myCards: TombalaCard[];
  error?: string;
}

/** Response from getting game state */
export interface GetGameStateResponse {
  success: boolean;
  gameState: GameState;
  myCards: TombalaCard[] | null;
  isHost: boolean;
  error?: string;
}

/** Response from drawing a number */
export interface DrawNumberResponse {
  success: boolean;
  drawnNumber: number;
  gameState: GameState;
  autoMarks: { [playerId: string]: number[] };
  error?: string;
}

/** Response from claiming a prize */
export interface ClaimPrizeResponse {
  success: boolean;
  validated: boolean;
  prizeType: PrizeType;
  gameState?: GameState;
  message?: string;
  error?: string;
}

/** Response from heartbeat */
export interface HeartbeatResponse {
  success: boolean;
  activePlayers: ActivePlayer[];
  error?: string;
}

/** Active player info from heartbeat */
export interface ActivePlayer {
  id: string;
  name: string;
  isHost: boolean;
}

// ============================================================
// LEADERBOARD TYPES
// ============================================================

/** Individual leaderboard entry */
export interface LeaderboardEntry {
  rank: number;
  cognitoId: string;
  displayName: string;
  totalPoints: number;
  wins: {
    tombala: number;
    ikiCinko: number;
    cinko: number;
  };
  gamesPlayed: number;
  gamesHosted: number;
  lastPlayedAt: string;
}

/** Leaderboard response */
export interface LeaderboardResponse {
  success: boolean;
  leaderboard: LeaderboardEntry[];
  total: number;
  error?: string;
}

/** Player statistics */
export interface PlayerStats {
  cognitoId?: string;
  displayName?: string;
  rank: number | null;
  totalPoints: number;
  wins: {
    tombala: number;
    ikiCinko: number;
    cinko: number;
    total: number;
  };
  gamesPlayed: number;
  gamesHosted: number;
  winRate: string;
  firstPlayedAt?: string;
  lastPlayedAt?: string;
}

/** Player stats response */
export interface PlayerStatsResponse {
  success: boolean;
  stats: PlayerStats;
  error?: string;
}

/** Recent game entry */
export interface RecentGame {
  gameCode: string;
  status: GameStatus;
  createdAt: string;
  completedAt: string;
  totalDraws: number;
  wasHost: boolean;
  playerCount: number;
  prizes: {
    cinko: boolean;
    ikiCinko: boolean;
    tombala: boolean;
  };
}

/** Recent games response */
export interface RecentGamesResponse {
  success: boolean;
  games: RecentGame[];
  error?: string;
}

/** Active game check response */
export interface ActiveGameResponse {
  success: boolean;
  hasActiveGame: boolean;
  gameCode?: string;
  gameState?: GameState;
  error?: string;
}

// ============================================================
// HOOK TYPES
// ============================================================

/** Options for useTombalaGame hook */
export interface UseTombalaGameOptions {
  gameCode: string;
  pollingInterval?: number;
  onNumberDrawn?: (number: number) => void;
  onPrizeClaimed?: (prize: PrizeClaim, prizeType: PrizeType) => void;
  onPlayerJoined?: (player: { id: string; name: string }) => void;
  onPlayerLeft?: (playerId: string) => void;
  onGameStarted?: () => void;
  onGameEnded?: (result: GameState) => void;
}

/** Return type for useTombalaGame hook */
export interface UseTombalaGameReturn {
  gameState: GameState | null;
  myCards: TombalaCard[] | null;
  isHost: boolean;
  isLoading: boolean;
  error: string | null;

  // Actions
  drawNumber: () => Promise<DrawNumberResponse>;
  markNumber: (num: number) => Promise<{ success: boolean; markedNumbers: number[] }>;
  claimPrize: (type: PrizeType) => Promise<ClaimPrizeResponse>;
  startGame: () => Promise<{ success: boolean; gameState?: GameState }>;
  leaveGame: () => Promise<{ success: boolean }>;

  // State helpers
  isMyTurn: boolean;
  canClaimCinko: boolean;
  canClaimIkiCinko: boolean;
  canClaimTombala: boolean;
}

// ============================================================
// COMPONENT PROPS TYPES
// ============================================================

/** Props for TombalaCard component */
export interface TombalaCardProps {
  card: TombalaCard;
  markedNumbers: number[];
  drawnNumbers: number[];
  onMarkNumber?: (number: number) => void;
  isInteractive?: boolean;
  showCompletedRows?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

/** Props for NumberBoard component */
export interface NumberBoardProps {
  drawnNumbers: number[];
  currentNumber: number | null;
  cardNumbers?: number[];
  onNumberClick?: (number: number) => void;
}

/** Props for PlayerList component */
export interface PlayerListProps {
  players: PlayersMap;
  currentUserId: string;
  activePlayers?: ActivePlayer[];
}

/** Props for GameLobby component */
export interface GameLobbyProps {
  gameState: GameState;
  isHost: boolean;
  onStartGame: () => void;
  onLeaveGame: () => void;
}

/** Props for WinnerModal component */
export interface WinnerModalProps {
  isOpen: boolean;
  prizeType: PrizeType;
  winnerName: string;
  isMe: boolean;
  onClose: () => void;
}

// ============================================================
// UTILITY TYPES
// ============================================================

/** Points per prize type */
export const PRIZE_POINTS: Record<PrizeType, number> = {
  cinko: 25,
  ikiCinko: 50,
  tombala: 100
};

/** Prize display names (Turkish) */
export const PRIZE_NAMES: Record<PrizeType, string> = {
  cinko: 'Çinko',
  ikiCinko: 'İki Çinko',
  tombala: 'Tombala'
};

/** Check if a player object is the full PlayerSelf type */
export function isPlayerSelf(player: PlayerSelf | PlayerOther): player is PlayerSelf {
  return 'cards' in player && 'marked' in player;
}
