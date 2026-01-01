/**
 * useTombalaGame - React hook for Tombala game state management
 * Created: 2025-12-31
 * Updated: 2025-12-31 - Fixed polling restart issue using callback refs
 * Updated: 2025-12-31 - Fixed prize eligibility check to match backend (single card validation)
 * Purpose: Polling-based real-time game state synchronization
 */

'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import * as tombalaApi from '@/lib/api/tombala';
import type {
  GameState,
  TombalaCard,
  UseTombalaGameOptions,
  UseTombalaGameReturn,
  PrizeType,
  DrawNumberResponse,
  ClaimPrizeResponse
} from '@/types/tombala';

// Polling intervals by game status
const POLLING_INTERVALS = {
  waiting: 2000,      // 2s - waiting for players
  in_progress: 750,   // 750ms - active game
  completed: 0,       // No polling
  cancelled: 0        // No polling
};

// Heartbeat interval
const HEARTBEAT_INTERVAL = 15000; // 15 seconds

export function useTombalaGame(options: UseTombalaGameOptions): UseTombalaGameReturn {
  const {
    gameCode,
    pollingInterval,
    onNumberDrawn,
    onPrizeClaimed,
    onPlayerJoined,
    onPlayerLeft,
    onGameStarted,
    onGameEnded
  } = options;

  // State
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [myCards, setMyCards] = useState<TombalaCard[] | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Refs for tracking previous state (for change detection)
  const prevStateRef = useRef<GameState | null>(null);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);
  const heartbeatRef = useRef<NodeJS.Timeout | null>(null);

  // Store callbacks in refs to avoid recreating detectChanges/fetchGameState
  // This prevents polling from restarting on every render
  const callbacksRef = useRef({
    onNumberDrawn,
    onPrizeClaimed,
    onPlayerJoined,
    onPlayerLeft,
    onGameStarted,
    onGameEnded
  });

  // Keep refs up to date
  useEffect(() => {
    callbacksRef.current = {
      onNumberDrawn,
      onPrizeClaimed,
      onPlayerJoined,
      onPlayerLeft,
      onGameStarted,
      onGameEnded
    };
  }, [onNumberDrawn, onPrizeClaimed, onPlayerJoined, onPlayerLeft, onGameStarted, onGameEnded]);

  /**
   * Detect changes between states and trigger callbacks
   * Uses refs for callbacks to maintain stable reference
   */
  const detectChanges = useCallback((prevState: GameState | null, newState: GameState) => {
    if (!prevState) return;
    const cbs = callbacksRef.current;

    // New number drawn
    if (newState.drawnNumbers.length > prevState.drawnNumbers.length) {
      const newNumber = newState.currentNumber;
      if (newNumber && cbs.onNumberDrawn) {
        cbs.onNumberDrawn(newNumber);
      }
    }

    // Prize claimed
    for (const prizeType of ['cinko', 'ikiCinko', 'tombala'] as PrizeType[]) {
      if (!prevState.prizes[prizeType] && newState.prizes[prizeType]) {
        if (cbs.onPrizeClaimed) {
          cbs.onPrizeClaimed(newState.prizes[prizeType]!, prizeType);
        }
      }
    }

    // Player joined
    const prevPlayerIds = Object.keys(prevState.players);
    const newPlayerIds = Object.keys(newState.players);
    for (const playerId of newPlayerIds) {
      if (!prevPlayerIds.includes(playerId)) {
        const player = newState.players[playerId];
        if (cbs.onPlayerJoined) {
          cbs.onPlayerJoined({ id: playerId, name: player.name });
        }
      }
    }

    // Player left
    for (const playerId of prevPlayerIds) {
      if (!newPlayerIds.includes(playerId)) {
        if (cbs.onPlayerLeft) {
          cbs.onPlayerLeft(playerId);
        }
      }
    }

    // Game started
    if (prevState.status === 'waiting' && newState.status === 'in_progress') {
      if (cbs.onGameStarted) {
        cbs.onGameStarted();
      }
    }

    // Game ended
    if (prevState.status === 'in_progress' &&
        (newState.status === 'completed' || newState.status === 'cancelled')) {
      if (cbs.onGameEnded) {
        cbs.onGameEnded(newState);
      }
    }
  }, []); // No dependencies - uses refs

  /**
   * Fetch game state
   */
  const fetchGameState = useCallback(async () => {
    try {
      const response = await tombalaApi.getGameState(gameCode);

      if (response.success) {
        detectChanges(prevStateRef.current, response.gameState);
        prevStateRef.current = response.gameState;

        setGameState(response.gameState);
        setMyCards(response.myCards);
        setIsHost(response.isHost);
        setError(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch game state');
    } finally {
      setIsLoading(false);
    }
  }, [gameCode, detectChanges]);

  /**
   * Send heartbeat
   */
  const sendHeartbeat = useCallback(async () => {
    try {
      await tombalaApi.sendHeartbeat(gameCode);
    } catch {
      // Silent fail for heartbeat
    }
  }, [gameCode]);

  // Initial fetch and polling setup
  useEffect(() => {
    fetchGameState();

    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
      }
      if (heartbeatRef.current) {
        clearInterval(heartbeatRef.current);
      }
    };
  }, [fetchGameState]);

  // Update polling interval based on game status
  useEffect(() => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
    }

    const status = gameState?.status || 'waiting';
    const interval = pollingInterval || POLLING_INTERVALS[status];

    if (interval > 0) {
      pollingRef.current = setInterval(fetchGameState, interval);
    }

    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
      }
    };
  }, [gameState?.status, pollingInterval, fetchGameState]);

  // Heartbeat for presence
  useEffect(() => {
    if (gameState?.status === 'waiting' || gameState?.status === 'in_progress') {
      sendHeartbeat(); // Send immediately
      heartbeatRef.current = setInterval(sendHeartbeat, HEARTBEAT_INTERVAL);
    }

    return () => {
      if (heartbeatRef.current) {
        clearInterval(heartbeatRef.current);
      }
    };
  }, [gameState?.status, sendHeartbeat]);

  // ============================================================
  // ACTIONS
  // ============================================================

  const drawNumber = useCallback(async (): Promise<DrawNumberResponse> => {
    const response = await tombalaApi.drawNumber(gameCode);
    if (response.success) {
      setGameState(response.gameState);
    }
    return response;
  }, [gameCode]);

  const markNumber = useCallback(async (num: number) => {
    const response = await tombalaApi.markNumber(gameCode, num);
    if (response.success && myCards) {
      // Update local state immediately for responsiveness
      fetchGameState();
    }
    return response;
  }, [gameCode, myCards, fetchGameState]);

  const claimPrize = useCallback(async (type: PrizeType): Promise<ClaimPrizeResponse> => {
    const response = await tombalaApi.claimPrize(gameCode, type);
    if (response.success && response.gameState) {
      setGameState(response.gameState);
    }
    return response;
  }, [gameCode]);

  const startGame = useCallback(async () => {
    const response = await tombalaApi.startGame(gameCode);
    if (response.success && response.gameState) {
      setGameState(response.gameState);
    }
    return response;
  }, [gameCode]);

  const leaveGame = useCallback(async () => {
    const response = await tombalaApi.leaveGame(gameCode);
    return response;
  }, [gameCode]);

  // ============================================================
  // STATE HELPERS
  // ============================================================

  // Get my marked numbers
  const getMyMarkedNumbers = useCallback((): number[] => {
    if (!gameState || !myCards) return [];
    // Find the player with cards (that's us)
    for (const player of Object.values(gameState.players)) {
      if ('marked' in player) {
        return player.marked;
      }
    }
    return [];
  }, [gameState, myCards]);

  // Helper: Count completed rows for a single card
  const countCompletedRowsForCard = useCallback((card: TombalaCard, marked: number[]): number => {
    let count = 0;
    for (const row of card) {
      const rowNumbers = row.filter((n): n is number => n !== null);
      const allMarked = rowNumbers.every(n => marked.includes(n));
      if (allMarked) count++;
    }
    return count;
  }, []);

  // Check if I can claim a prize
  // IMPORTANT: Backend validates that any SINGLE card meets the criteria, not total rows across all cards
  const checkCanClaimPrize = useCallback((prizeType: PrizeType): boolean => {
    if (!gameState || !myCards || myCards.length === 0 || gameState.status !== 'in_progress') return false;
    if (gameState.prizes[prizeType]) return false; // Already claimed

    const marked = getMyMarkedNumbers();

    // For each prize type, check if ANY single card qualifies
    // This matches backend validation in TombalaGameService.claimPrize
    switch (prizeType) {
      case 'cinko': {
        // Any card with at least 1 complete row
        if (gameState.prizes.cinko) return false;
        for (const card of myCards) {
          if (countCompletedRowsForCard(card, marked) >= 1) return true;
        }
        return false;
      }
      case 'ikiCinko': {
        // Cinko must be claimed first, then any SINGLE card with 2+ complete rows
        if (!gameState.prizes.cinko || gameState.prizes.ikiCinko) return false;
        for (const card of myCards) {
          if (countCompletedRowsForCard(card, marked) >= 2) return true;
        }
        return false;
      }
      case 'tombala': {
        // İki Çinko must be claimed first, then any SINGLE card with ALL 3 rows complete
        if (!gameState.prizes.ikiCinko || gameState.prizes.tombala) return false;
        for (const card of myCards) {
          if (countCompletedRowsForCard(card, marked) === 3) return true;
        }
        return false;
      }
      default:
        return false;
    }
  }, [gameState, myCards, getMyMarkedNumbers, countCompletedRowsForCard]);

  return {
    gameState,
    myCards,
    isHost,
    isLoading,
    error,

    // Actions
    drawNumber,
    markNumber,
    claimPrize,
    startGame,
    leaveGame,

    // State helpers
    isMyTurn: isHost && gameState?.status === 'in_progress',
    canClaimCinko: checkCanClaimPrize('cinko'),
    canClaimIkiCinko: checkCanClaimPrize('ikiCinko'),
    canClaimTombala: checkCanClaimPrize('tombala')
  };
}
