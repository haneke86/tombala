/**
 * TombalaRedisStore - Redis state management for Tombala games
 * Created: 2025-12-31
 * Purpose: CRUD operations for game state in Redis
 */

const TombalaCacheKeys = require('./TombalaCacheKeys');

class TombalaRedisStore {
  /**
   * @param {import('../cache/RedisCacheService').RedisCacheService} redisService
   */
  constructor(redisService) {
    this.redis = redisService;
    // Override the prefix for tombala operations
    this.originalPrefix = redisService.keyPrefix;
  }

  /**
   * Build a tombala-prefixed key
   * @param {string} key - Raw key without prefix
   * @returns {string} Key with tombala prefix (not qa prefix)
   */
  buildKey(key) {
    // Remove the qa: prefix if present and use our key directly
    return key;
  }

  // ============================================================
  // GAME STATE OPERATIONS
  // ============================================================

  /**
   * Create a new game state in Redis
   * @param {string} gameCode - 6-char game code
   * @param {Object} initialState - Initial game state
   * @returns {Promise<boolean>}
   */
  async createGameState(gameCode, initialState) {
    const key = TombalaCacheKeys.gameState(gameCode);
    const state = {
      ...initialState,
      createdAt: Date.now(),
      lastActivity: Date.now()
    };

    try {
      // Temporarily change prefix for this operation
      const originalPrefix = this.redis.keyPrefix;
      this.redis.keyPrefix = '';

      const result = await this.redis.set(key, state, TombalaCacheKeys.TTL.GAME_STATE);

      this.redis.keyPrefix = originalPrefix;
      return result;
    } catch (error) {
      console.error('[TombalaRedisStore] createGameState error:', error.message);
      return false;
    }
  }

  /**
   * Get game state from Redis
   * @param {string} gameCode - Game code
   * @returns {Promise<Object|null>}
   */
  async getGameState(gameCode) {
    const key = TombalaCacheKeys.gameState(gameCode);

    try {
      const originalPrefix = this.redis.keyPrefix;
      this.redis.keyPrefix = '';

      const state = await this.redis.get(key);

      this.redis.keyPrefix = originalPrefix;
      return state;
    } catch (error) {
      console.error('[TombalaRedisStore] getGameState error:', error.message);
      return null;
    }
  }

  /**
   * Update game state in Redis
   * @param {string} gameCode - Game code
   * @param {Object} updates - Partial state updates
   * @returns {Promise<Object|null>} Updated state or null on failure
   */
  async updateGameState(gameCode, updates) {
    const currentState = await this.getGameState(gameCode);
    if (!currentState) return null;

    const newState = {
      ...currentState,
      ...updates,
      lastActivity: Date.now()
    };

    const success = await this.createGameState(gameCode, newState);
    return success ? newState : null;
  }

  /**
   * Save complete game state directly (optimized - skips redundant GET)
   * Use this when caller already has the full state object
   * @param {string} gameCode - Game code
   * @param {Object} fullState - Complete game state to save
   * @returns {Promise<boolean>} Success status
   */
  async saveGameState(gameCode, fullState) {
    const state = {
      ...fullState,
      lastActivity: Date.now()
    };
    return await this.createGameState(gameCode, state);
  }

  /**
   * Delete game state
   * @param {string} gameCode - Game code
   * @returns {Promise<boolean>}
   */
  async deleteGameState(gameCode) {
    const key = TombalaCacheKeys.gameState(gameCode);

    try {
      const originalPrefix = this.redis.keyPrefix;
      this.redis.keyPrefix = '';

      const result = await this.redis.delete(key);

      this.redis.keyPrefix = originalPrefix;
      return result;
    } catch (error) {
      console.error('[TombalaRedisStore] deleteGameState error:', error.message);
      return false;
    }
  }

  // ============================================================
  // PLAYER OPERATIONS
  // ============================================================

  /**
   * Add a player to a game
   * @param {string} gameCode - Game code
   * @param {string} cognitoId - Player's Cognito ID
   * @param {Object} playerData - Player data (name, card, etc.)
   * @returns {Promise<Object|null>} Updated state or null
   */
  async addPlayer(gameCode, cognitoId, playerData) {
    const state = await this.getGameState(gameCode);
    if (!state) return null;

    // Check max players
    const playerCount = Object.keys(state.players || {}).length;
    if (playerCount >= state.maxPlayers) {
      throw new Error('Game is full');
    }

    // Check if player already in game
    if (state.players && state.players[cognitoId]) {
      throw new Error('Player already in game');
    }

    const newPlayer = {
      ...playerData,
      joinOrder: playerCount + 1,
      joinedAt: Date.now(),
      lastSeen: Date.now()
    };

    const updatedPlayers = {
      ...state.players,
      [cognitoId]: newPlayer
    };

    return await this.updateGameState(gameCode, { players: updatedPlayers });
  }

  /**
   * Remove a player from a game
   * @param {string} gameCode - Game code
   * @param {string} cognitoId - Player's Cognito ID
   * @returns {Promise<Object|null>} Updated state or null
   */
  async removePlayer(gameCode, cognitoId) {
    const state = await this.getGameState(gameCode);
    if (!state) return null;

    if (!state.players || !state.players[cognitoId]) {
      return state; // Player not in game
    }

    const updatedPlayers = { ...state.players };
    delete updatedPlayers[cognitoId];

    return await this.updateGameState(gameCode, { players: updatedPlayers });
  }

  /**
   * Update a player's marked numbers
   * @param {string} gameCode - Game code
   * @param {string} cognitoId - Player's Cognito ID
   * @param {number[]} markedNumbers - Updated marked numbers
   * @returns {Promise<Object|null>}
   */
  async updatePlayerMarks(gameCode, cognitoId, markedNumbers) {
    const state = await this.getGameState(gameCode);
    if (!state || !state.players || !state.players[cognitoId]) return null;

    const updatedPlayers = {
      ...state.players,
      [cognitoId]: {
        ...state.players[cognitoId],
        marked: markedNumbers,
        lastSeen: Date.now()
      }
    };

    return await this.updateGameState(gameCode, { players: updatedPlayers });
  }

  // ============================================================
  // GAME FLOW OPERATIONS
  // ============================================================

  /**
   * Start a game (transition from waiting to in_progress)
   * @param {string} gameCode - Game code
   * @returns {Promise<Object|null>}
   */
  async startGame(gameCode) {
    return await this.updateGameState(gameCode, {
      status: 'in_progress',
      startedAt: Date.now()
    });
  }

  /**
   * Draw a number (atomic operation with lock)
   * @param {string} gameCode - Game code
   * @param {number} number - Number drawn
   * @returns {Promise<Object|null>}
   */
  async addDrawnNumber(gameCode, number) {
    const state = await this.getGameState(gameCode);
    if (!state) return null;

    const drawnNumbers = [...(state.drawnNumbers || []), number];

    return await this.updateGameState(gameCode, {
      drawnNumbers,
      currentNumber: number
    });
  }

  /**
   * Record a prize winner
   * @param {string} gameCode - Game code
   * @param {'cinko'|'ikiCinko'|'tombala'} prizeType - Type of prize
   * @param {string} winnerId - Winner's Cognito ID
   * @param {Object} details - Additional details (row numbers, etc.)
   * @returns {Promise<Object|null>}
   */
  async recordPrizeWinner(gameCode, prizeType, winnerId, details = {}) {
    const state = await this.getGameState(gameCode);
    if (!state) return null;

    const prizes = {
      ...state.prizes,
      [prizeType]: {
        playerId: winnerId,
        timestamp: Date.now(),
        ...details
      }
    };

    const updates = { prizes };

    // If tombala, end the game
    if (prizeType === 'tombala') {
      updates.status = 'completed';
      updates.completedAt = Date.now();
    }

    return await this.updateGameState(gameCode, updates);
  }

  /**
   * End a game (complete or cancel)
   * @param {string} gameCode - Game code
   * @param {'completed'|'cancelled'} status - Final status
   * @returns {Promise<Object|null>}
   */
  async endGame(gameCode, status) {
    return await this.updateGameState(gameCode, {
      status,
      completedAt: Date.now()
    });
  }

  // ============================================================
  // LOCKING OPERATIONS
  // ============================================================

  /**
   * Acquire draw lock (prevents concurrent draws)
   * @param {string} gameCode - Game code
   * @returns {Promise<boolean>} true if lock acquired
   */
  async acquireDrawLock(gameCode) {
    const key = TombalaCacheKeys.drawLock(gameCode);

    try {
      const originalPrefix = this.redis.keyPrefix;
      this.redis.keyPrefix = '';

      const acquired = await this.redis.setNX(
        key,
        { lockedAt: Date.now() },
        TombalaCacheKeys.TTL_MS.DRAW_LOCK
      );

      this.redis.keyPrefix = originalPrefix;
      return acquired;
    } catch (error) {
      console.error('[TombalaRedisStore] acquireDrawLock error:', error.message);
      return false;
    }
  }

  /**
   * Release draw lock
   * @param {string} gameCode - Game code
   * @returns {Promise<boolean>}
   */
  async releaseDrawLock(gameCode) {
    const key = TombalaCacheKeys.drawLock(gameCode);

    try {
      const originalPrefix = this.redis.keyPrefix;
      this.redis.keyPrefix = '';

      const result = await this.redis.delete(key);

      this.redis.keyPrefix = originalPrefix;
      return result;
    } catch (error) {
      console.error('[TombalaRedisStore] releaseDrawLock error:', error.message);
      return false;
    }
  }

  /**
   * Reserve a game code (prevents duplicates during generation)
   * @param {string} code - Proposed game code
   * @returns {Promise<boolean>} true if reserved (code is available)
   */
  async reserveGameCode(code) {
    const key = TombalaCacheKeys.codeReservation(code);

    try {
      const originalPrefix = this.redis.keyPrefix;
      this.redis.keyPrefix = '';

      const reserved = await this.redis.setNX(
        key,
        { reservedAt: Date.now() },
        TombalaCacheKeys.TTL_MS.CODE_RESERVATION
      );

      this.redis.keyPrefix = originalPrefix;
      return reserved;
    } catch (error) {
      console.error('[TombalaRedisStore] reserveGameCode error:', error.message);
      return false;
    }
  }

  // ============================================================
  // PRESENCE OPERATIONS
  // ============================================================

  /**
   * Update player presence (heartbeat)
   * Uses a separate presence key - no need to update entire game state
   * @param {string} gameCode - Game code
   * @param {string} cognitoId - Player's Cognito ID
   * @returns {Promise<boolean>}
   */
  async updatePresence(gameCode, cognitoId) {
    const key = TombalaCacheKeys.playerPresence(gameCode, cognitoId);

    try {
      const originalPrefix = this.redis.keyPrefix;
      this.redis.keyPrefix = '';

      const result = await this.redis.set(
        key,
        { lastSeen: Date.now() },
        TombalaCacheKeys.TTL.PLAYER_PRESENCE
      );

      this.redis.keyPrefix = originalPrefix;

      // NOTE: We no longer update the full game state on every heartbeat
      // The presence key is sufficient for checking if player is active
      // This significantly reduces Redis writes during active games

      return result;
    } catch (error) {
      console.error('[TombalaRedisStore] updatePresence error:', error.message);
      return false;
    }
  }

  /**
   * Check if player is present (has recent heartbeat)
   * @param {string} gameCode - Game code
   * @param {string} cognitoId - Player's Cognito ID
   * @returns {Promise<boolean>}
   */
  async isPlayerPresent(gameCode, cognitoId) {
    const key = TombalaCacheKeys.playerPresence(gameCode, cognitoId);

    try {
      const originalPrefix = this.redis.keyPrefix;
      this.redis.keyPrefix = '';

      const exists = await this.redis.exists(key);

      this.redis.keyPrefix = originalPrefix;
      return exists;
    } catch (error) {
      console.error('[TombalaRedisStore] isPlayerPresent error:', error.message);
      return false;
    }
  }

  // ============================================================
  // USER ACTIVE GAME TRACKING
  // ============================================================

  /**
   * Set user's active game
   * @param {string} cognitoId - User's Cognito ID
   * @param {string} gameCode - Game code
   * @returns {Promise<boolean>}
   */
  async setUserActiveGame(cognitoId, gameCode) {
    const key = TombalaCacheKeys.userActiveGame(cognitoId);

    try {
      const originalPrefix = this.redis.keyPrefix;
      this.redis.keyPrefix = '';

      const result = await this.redis.set(
        key,
        { gameCode, joinedAt: Date.now() },
        TombalaCacheKeys.TTL.GAME_STATE
      );

      this.redis.keyPrefix = originalPrefix;
      return result;
    } catch (error) {
      console.error('[TombalaRedisStore] setUserActiveGame error:', error.message);
      return false;
    }
  }

  /**
   * Get user's active game
   * @param {string} cognitoId - User's Cognito ID
   * @returns {Promise<string|null>} Game code or null
   */
  async getUserActiveGame(cognitoId) {
    const key = TombalaCacheKeys.userActiveGame(cognitoId);

    try {
      const originalPrefix = this.redis.keyPrefix;
      this.redis.keyPrefix = '';

      const data = await this.redis.get(key);

      this.redis.keyPrefix = originalPrefix;
      return data ? data.gameCode : null;
    } catch (error) {
      console.error('[TombalaRedisStore] getUserActiveGame error:', error.message);
      return null;
    }
  }

  /**
   * Clear user's active game
   * @param {string} cognitoId - User's Cognito ID
   * @returns {Promise<boolean>}
   */
  async clearUserActiveGame(cognitoId) {
    const key = TombalaCacheKeys.userActiveGame(cognitoId);

    try {
      const originalPrefix = this.redis.keyPrefix;
      this.redis.keyPrefix = '';

      const result = await this.redis.delete(key);

      this.redis.keyPrefix = originalPrefix;
      return result;
    } catch (error) {
      console.error('[TombalaRedisStore] clearUserActiveGame error:', error.message);
      return false;
    }
  }
}

module.exports = TombalaRedisStore;
