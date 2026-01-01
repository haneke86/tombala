/**
 * Tombala Game API Client (Standalone Version)
 * Created: 2025-01-01
 * Purpose: API functions for Tombala multiplayer game
 */

import type {
  CreateGameResponse,
  JoinGameResponse,
  GetGameStateResponse,
  DrawNumberResponse,
  ClaimPrizeResponse,
  HeartbeatResponse,
  LeaderboardResponse,
  PlayerStatsResponse,
  RecentGamesResponse,
  ActiveGameResponse,
  PrizeType
} from '@/types/tombala';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

// Simple user ID storage (in production, use proper auth)
let currentUserId: string | null = null;
let currentUserName: string | null = null;

export function setUser(userId: string, userName: string) {
  currentUserId = userId;
  currentUserName = userName;
  if (typeof window !== 'undefined') {
    localStorage.setItem('tombala_user_id', userId);
    localStorage.setItem('tombala_user_name', userName);
  }
}

export function getUser(): { id: string; name: string } | null {
  if (currentUserId && currentUserName) {
    return { id: currentUserId, name: currentUserName };
  }
  if (typeof window !== 'undefined') {
    const id = localStorage.getItem('tombala_user_id');
    const name = localStorage.getItem('tombala_user_name');
    if (id && name) {
      currentUserId = id;
      currentUserName = name;
      return { id, name };
    }
  }
  return null;
}

/**
 * Helper to make authenticated requests
 */
async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const user = getUser();
  if (!user) {
    throw new Error('Not authenticated. Please set user first.');
  }

  const url = `${API_BASE}${path}`;
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    'x-user-id': user.id,
    'x-user-name': user.name,
    ...options.headers,
  };

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'API request failed');
  }

  return data as T;
}

// ============================================================
// GAME MANAGEMENT
// ============================================================

export async function createGame(
  maxPlayers: number = 4,
  cardsPerPlayer: number = 2
): Promise<CreateGameResponse> {
  return apiRequest<CreateGameResponse>('/api/tombala/games', {
    method: 'POST',
    body: JSON.stringify({ maxPlayers, cardsPerPlayer }),
  });
}

export async function getGameState(gameCode: string): Promise<GetGameStateResponse> {
  return apiRequest<GetGameStateResponse>(`/api/tombala/games/${gameCode}`);
}

export async function joinGame(gameCode: string): Promise<JoinGameResponse> {
  return apiRequest<JoinGameResponse>(`/api/tombala/games/${gameCode}/join`, {
    method: 'POST',
  });
}

export async function leaveGame(gameCode: string): Promise<{ success: boolean }> {
  return apiRequest<{ success: boolean }>(`/api/tombala/games/${gameCode}/leave`, {
    method: 'POST',
  });
}

export async function cancelGame(gameCode: string): Promise<{ success: boolean }> {
  return apiRequest<{ success: boolean }>(`/api/tombala/games/${gameCode}`, {
    method: 'DELETE',
  });
}

// ============================================================
// GAME FLOW
// ============================================================

export async function startGame(gameCode: string): Promise<{ success: boolean; gameState: any }> {
  return apiRequest<{ success: boolean; gameState: any }>(`/api/tombala/games/${gameCode}/start`, {
    method: 'POST',
  });
}

export async function drawNumber(gameCode: string): Promise<DrawNumberResponse> {
  return apiRequest<DrawNumberResponse>(`/api/tombala/games/${gameCode}/draw`, {
    method: 'POST',
  });
}

export async function markNumber(
  gameCode: string,
  cardIndex: number,
  number: number
): Promise<{ success: boolean; card: any }> {
  return apiRequest<{ success: boolean; card: any }>(`/api/tombala/games/${gameCode}/mark`, {
    method: 'POST',
    body: JSON.stringify({ cardIndex, number }),
  });
}

export async function claimPrize(
  gameCode: string,
  cardIndex: number,
  prizeType: PrizeType
): Promise<ClaimPrizeResponse> {
  return apiRequest<ClaimPrizeResponse>(`/api/tombala/games/${gameCode}/claim`, {
    method: 'POST',
    body: JSON.stringify({ cardIndex, prizeType }),
  });
}

export async function sendHeartbeat(gameCode: string): Promise<HeartbeatResponse> {
  return apiRequest<HeartbeatResponse>(`/api/tombala/games/${gameCode}/heartbeat`, {
    method: 'POST',
  });
}

// ============================================================
// LEADERBOARD & STATS
// ============================================================

export async function getLeaderboard(limit: number = 10): Promise<LeaderboardResponse> {
  return apiRequest<LeaderboardResponse>(`/api/tombala/leaderboard?limit=${limit}`);
}

export async function getPlayerStats(): Promise<PlayerStatsResponse> {
  return apiRequest<PlayerStatsResponse>('/api/tombala/me/stats');
}

export async function getRecentGames(limit: number = 10): Promise<RecentGamesResponse> {
  return apiRequest<RecentGamesResponse>(`/api/tombala/me/games?limit=${limit}`);
}

export async function getActiveGame(): Promise<ActiveGameResponse> {
  return apiRequest<ActiveGameResponse>('/api/tombala/me/active-game');
}
