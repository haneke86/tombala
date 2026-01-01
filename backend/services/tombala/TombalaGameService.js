/**
 * TombalaGameService - Core game logic orchestration
 * Created: 2025-12-31
 * Purpose: Main service for Tombala game operations
 */

const TombalaCardGenerator = require('./TombalaCardGenerator');
const TombalaRedisStore = require('./TombalaRedisStore');
const TombalaCacheKeys = require('./TombalaCacheKeys');

class TombalaGameService {
  /**
   * @param {Object} pool - PostgreSQL connection pool
   * @param {import('../cache/RedisCacheService').RedisCacheService} redisService
   */
  constructor(pool, redisService) {
    this.pool = pool;
    this.redis = redisService;
    this.store = new TombalaRedisStore(redisService);
  }

  // ============================================================
  // GAME CREATION & JOINING
  // ============================================================

  /**
   * Generate a unique 6-character game code
   * @returns {Promise<string>}
   */
  async generateGameCode() {
    const characters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Exclude confusing chars I,O,0,1
    let attempts = 0;
    const maxAttempts = 10;

    while (attempts < maxAttempts) {
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += characters.charAt(Math.floor(Math.random() * characters.length));
      }

      // Try to reserve the code atomically
      const reserved = await this.store.reserveGameCode(code);
      if (reserved) {
        return code;
      }

      attempts++;
    }

    throw new Error('Failed to generate unique game code');
  }

  /**
   * Generate multiple cards for a player
   * @param {number} count - Number of cards to generate (1-4)
   * @returns {Array} Array of valid cards
   */
  generateMultipleCards(count) {
    const cards = [];
    for (let i = 0; i < count; i++) {
      const card = TombalaCardGenerator.generateCard();
      const validation = TombalaCardGenerator.validateCard(card);
      if (!validation.valid) {
        throw new Error(`Invalid card generated: ${validation.errors.join(', ')}`);
      }
      cards.push(card);
    }
    return cards;
  }

  /**
   * Create a new game
   * @param {string} hostCognitoId - Host's Cognito ID
   * @param {string} hostName - Host's display name
   * @param {Object} options - Game options
   * @param {number} options.maxPlayers - Max players (2-6, default 6)
   * @param {number} options.cardsPerPlayer - Cards per player (1-4, default 1)
   * @returns {Promise<Object>} { gameCode, gameState, hostCards }
   */
  async createGame(hostCognitoId, hostName, options = {}) {
    const maxPlayers = Math.min(6, Math.max(2, options.maxPlayers || 6));
    const cardsPerPlayer = Math.min(4, Math.max(1, options.cardsPerPlayer || 1));
    const gameCode = await this.generateGameCode();

    // Generate host's cards
    const hostCards = this.generateMultipleCards(cardsPerPlayer);

    // Initial game state
    const initialState = {
      gameCode,
      hostId: hostCognitoId,
      status: 'waiting',
      maxPlayers,
      cardsPerPlayer,
      players: {
        [hostCognitoId]: {
          name: hostName,
          cards: hostCards,
          marked: [],
          isHost: true,
          joinOrder: 1,
          joinedAt: Date.now(),
          lastSeen: Date.now()
        }
      },
      drawnNumbers: [],
      currentNumber: null,
      prizes: {
        cinko: null,
        ikiCinko: null,
        tombala: null
      }
    };

    // Save to Redis
    const success = await this.store.createGameState(gameCode, initialState);
    if (!success) {
      throw new Error('Failed to create game in Redis');
    }

    // Track user's active game
    await this.store.setUserActiveGame(hostCognitoId, gameCode);

    // Save to PostgreSQL (for history)
    await this.saveGameToDatabase(gameCode, hostCognitoId, maxPlayers, cardsPerPlayer);
    await this.savePlayerToDatabase(gameCode, hostCognitoId, hostCards, 1);

    return {
      gameCode,
      gameState: this.sanitizeGameState(initialState, hostCognitoId),
      myCards: hostCards
    };
  }

  /**
   * Join an existing game
   * @param {string} gameCode - Game code to join
   * @param {string} cognitoId - Player's Cognito ID
   * @param {string} displayName - Player's display name
   * @returns {Promise<Object>} { gameState, myCards }
   */
  async joinGame(gameCode, cognitoId, displayName) {
    const state = await this.store.getGameState(gameCode);

    if (!state) {
      throw new Error('Game not found');
    }

    if (state.status !== 'waiting') {
      throw new Error('Game has already started');
    }

    const playerCount = Object.keys(state.players).length;
    if (playerCount >= state.maxPlayers) {
      throw new Error('Game is full');
    }

    if (state.players[cognitoId]) {
      // Player already in game, return their state
      return {
        gameState: this.sanitizeGameState(state, cognitoId),
        myCards: state.players[cognitoId].cards
      };
    }

    // Generate player's cards (use game's cardsPerPlayer setting)
    const cardsPerPlayer = state.cardsPerPlayer || 1;
    const playerCards = this.generateMultipleCards(cardsPerPlayer);

    // Add player to game
    const playerData = {
      name: displayName,
      cards: playerCards,
      marked: [],
      isHost: false
    };

    const updatedState = await this.store.addPlayer(gameCode, cognitoId, playerData);
    if (!updatedState) {
      throw new Error('Failed to join game');
    }

    // Track user's active game
    await this.store.setUserActiveGame(cognitoId, gameCode);

    // Save to PostgreSQL
    const joinOrder = Object.keys(updatedState.players).length;
    await this.savePlayerToDatabase(gameCode, cognitoId, playerCards, joinOrder);

    return {
      gameState: this.sanitizeGameState(updatedState, cognitoId),
      myCards: playerCards
    };
  }

  /**
   * Leave a game
   * @param {string} gameCode - Game code
   * @param {string} cognitoId - Player's Cognito ID
   * @returns {Promise<Object>} Updated game state
   */
  async leaveGame(gameCode, cognitoId) {
    const state = await this.store.getGameState(gameCode);

    if (!state) {
      throw new Error('Game not found');
    }

    // If host leaves during waiting, cancel the game
    if (state.hostId === cognitoId && state.status === 'waiting') {
      await this.cancelGame(gameCode, cognitoId);
      return { cancelled: true };
    }

    // Remove player
    const updatedState = await this.store.removePlayer(gameCode, cognitoId);
    await this.store.clearUserActiveGame(cognitoId);

    // Update PostgreSQL
    await this.removePlayerFromDatabase(gameCode, cognitoId);

    return { gameState: this.sanitizeGameState(updatedState, null) };
  }

  // ============================================================
  // GAME FLOW
  // ============================================================

  /**
   * Start the game (host only)
   * @param {string} gameCode - Game code
   * @param {string} hostCognitoId - Host's Cognito ID
   * @returns {Promise<Object>} Updated game state
   */
  async startGame(gameCode, hostCognitoId) {
    const state = await this.store.getGameState(gameCode);

    if (!state) {
      throw new Error('Game not found');
    }

    if (state.hostId !== hostCognitoId) {
      throw new Error('Only the host can start the game');
    }

    if (state.status !== 'waiting') {
      throw new Error('Game has already started');
    }

    const playerCount = Object.keys(state.players).length;
    if (playerCount < 2) {
      throw new Error('Need at least 2 players to start');
    }

    const updatedState = await this.store.startGame(gameCode);

    // Update PostgreSQL
    await this.updateGameStatusInDatabase(gameCode, 'in_progress');

    return { gameState: this.sanitizeGameState(updatedState, hostCognitoId) };
  }

  /**
   * Draw the next number (host only)
   * @param {string} gameCode - Game code
   * @param {string} hostCognitoId - Host's Cognito ID
   * @returns {Promise<Object>} { drawnNumber, gameState, autoMarks }
   */
  async drawNumber(gameCode, hostCognitoId) {
    // Acquire lock to prevent concurrent draws
    const lockAcquired = await this.store.acquireDrawLock(gameCode);
    if (!lockAcquired) {
      throw new Error('Another draw is in progress');
    }

    try {
      const state = await this.store.getGameState(gameCode);

      if (!state) {
        throw new Error('Game not found');
      }

      if (state.hostId !== hostCognitoId) {
        throw new Error('Only the host can draw numbers');
      }

      if (state.status !== 'in_progress') {
        throw new Error('Game is not in progress');
      }

      // Get remaining numbers (1-90 minus already drawn)
      // Using Set for O(1) lookup instead of O(n) includes
      const drawnSet = new Set(state.drawnNumbers);
      const remaining = [];
      for (let n = 1; n <= 90; n++) {
        if (!drawnSet.has(n)) remaining.push(n);
      }

      if (remaining.length === 0) {
        throw new Error('All numbers have been drawn');
      }

      // Draw random number
      const drawnNumber = remaining[Math.floor(Math.random() * remaining.length)];

      // OPTIMIZED: Batch all updates in a single state write
      // Auto-mark for all players who have this number AND update drawnNumbers in one operation
      const autoMarks = {};
      const updatedPlayers = { ...state.players };

      for (const [playerId, player] of Object.entries(state.players)) {
        // Support both single card (legacy) and multiple cards
        const playerCards = player.cards || (player.card ? [player.card] : []);
        // Collect all numbers from all cards
        const allCardNumbers = playerCards.flatMap(card => TombalaCardGenerator.getCardNumbers(card));

        if (allCardNumbers.includes(drawnNumber)) {
          const newMarked = [...player.marked, drawnNumber];
          updatedPlayers[playerId] = {
            ...player,
            marked: newMarked,
            lastSeen: Date.now()
          };
          autoMarks[playerId] = newMarked;
        }
      }

      // Build complete state and save directly (optimized - avoids redundant GET)
      const finalState = {
        ...state,
        drawnNumbers: [...state.drawnNumbers, drawnNumber],
        currentNumber: drawnNumber,
        players: updatedPlayers
      };

      await this.store.saveGameState(gameCode, finalState);

      return {
        drawnNumber,
        gameState: this.sanitizeGameState(finalState, hostCognitoId),
        autoMarks
      };
    } finally {
      // Always release lock
      await this.store.releaseDrawLock(gameCode);
    }
  }

  /**
   * Mark a number on player's card
   * @param {string} gameCode - Game code
   * @param {string} cognitoId - Player's Cognito ID
   * @param {number} number - Number to mark
   * @returns {Promise<Object>} Updated marked numbers
   */
  async markNumber(gameCode, cognitoId, number) {
    const state = await this.store.getGameState(gameCode);

    if (!state) {
      throw new Error('Game not found');
    }

    if (state.status !== 'in_progress') {
      throw new Error('Game is not in progress');
    }

    const player = state.players[cognitoId];
    if (!player) {
      throw new Error('Player not in game');
    }

    // Verify number is on player's card (support both single card and multiple cards)
    const playerCards = player.cards || (player.card ? [player.card] : []);
    const allCardNumbers = playerCards.flatMap(card => TombalaCardGenerator.getCardNumbers(card));
    if (!allCardNumbers.includes(number)) {
      throw new Error('Number is not on your card');
    }

    // Verify number has been drawn
    if (!state.drawnNumbers.includes(number)) {
      throw new Error('Number has not been drawn yet');
    }

    // Check if already marked
    if (player.marked.includes(number)) {
      return { markedNumbers: player.marked };
    }

    const newMarked = [...player.marked, number];
    await this.store.updatePlayerMarks(gameCode, cognitoId, newMarked);

    return { markedNumbers: newMarked };
  }

  /**
   * Claim a prize
   * @param {string} gameCode - Game code
   * @param {string} cognitoId - Player's Cognito ID
   * @param {'cinko'|'ikiCinko'|'tombala'} prizeType - Type of prize to claim
   * @returns {Promise<Object>} { success, validated, prizeType, gameState }
   */
  async claimPrize(gameCode, cognitoId, prizeType) {
    const state = await this.store.getGameState(gameCode);

    if (!state) {
      throw new Error('Game not found');
    }

    if (state.status !== 'in_progress') {
      throw new Error('Game is not in progress');
    }

    const player = state.players[cognitoId];
    if (!player) {
      throw new Error('Player not in game');
    }

    // Check if prize already claimed
    if (state.prizes[prizeType]) {
      throw new Error(`${prizeType} has already been claimed`);
    }

    // Handle both old (card) and new (cards) format
    const playerCards = player.cards || (player.card ? [player.card] : []);

    // Validate the claim - check across all player's cards
    let isValid = false;
    let details = {};

    switch (prizeType) {
      case 'cinko': {
        // Check if any card has a completed row
        for (let cardIdx = 0; cardIdx < playerCards.length; cardIdx++) {
          const result = TombalaCardGenerator.checkCinko(playerCards[cardIdx], player.marked);
          if (result.hasCinko) {
            isValid = true;
            details = { cardIndex: cardIdx, row: result.completedRow };
            break;
          }
        }
        break;
      }
      case 'ikiCinko': {
        // Must have cinko already claimed
        if (!state.prizes.cinko) {
          throw new Error('Çinko must be claimed first');
        }
        // Check if any card has 2 completed rows
        for (let cardIdx = 0; cardIdx < playerCards.length; cardIdx++) {
          const result = TombalaCardGenerator.checkIkiCinko(playerCards[cardIdx], player.marked);
          if (result.hasIkiCinko) {
            isValid = true;
            details = { cardIndex: cardIdx, rows: result.completedRows };
            break;
          }
        }
        break;
      }
      case 'tombala': {
        // Must have ikiCinko already claimed
        if (!state.prizes.ikiCinko) {
          throw new Error('İki Çinko must be claimed first');
        }
        // Check if any card has all rows completed
        for (let cardIdx = 0; cardIdx < playerCards.length; cardIdx++) {
          const result = TombalaCardGenerator.checkTombala(playerCards[cardIdx], player.marked);
          if (result.hasTombala) {
            isValid = true;
            details = { cardIndex: cardIdx };
            break;
          }
        }
        break;
      }
      default:
        throw new Error('Invalid prize type');
    }

    if (!isValid) {
      return {
        success: false,
        validated: false,
        prizeType,
        message: `Invalid ${prizeType} claim`
      };
    }

    // Record the winner
    const updatedState = await this.store.recordPrizeWinner(
      gameCode,
      prizeType,
      cognitoId,
      details
    );

    // Update leaderboard and database
    await this.recordWinInDatabase(gameCode, cognitoId, prizeType);

    // If tombala, game ends
    if (prizeType === 'tombala') {
      await this.finalizeGame(gameCode, updatedState);
    }

    return {
      success: true,
      validated: true,
      prizeType,
      gameState: this.sanitizeGameState(updatedState, cognitoId)
    };
  }

  /**
   * Cancel a game (host only, during waiting state)
   * @param {string} gameCode - Game code
   * @param {string} hostCognitoId - Host's Cognito ID
   * @returns {Promise<boolean>}
   */
  async cancelGame(gameCode, hostCognitoId) {
    const state = await this.store.getGameState(gameCode);

    if (!state) {
      throw new Error('Game not found');
    }

    if (state.hostId !== hostCognitoId) {
      throw new Error('Only the host can cancel the game');
    }

    // Clear all players' active game tracking
    for (const playerId of Object.keys(state.players)) {
      await this.store.clearUserActiveGame(playerId);
    }

    // Delete game state
    await this.store.deleteGameState(gameCode);

    // Update database
    await this.updateGameStatusInDatabase(gameCode, 'cancelled');

    return true;
  }

  // ============================================================
  // STATE RETRIEVAL
  // ============================================================

  /**
   * Get game state for a player
   * @param {string} gameCode - Game code
   * @param {string} cognitoId - Requesting player's Cognito ID
   * @returns {Promise<Object>} Sanitized game state
   */
  async getGameState(gameCode, cognitoId) {
    const state = await this.store.getGameState(gameCode);

    if (!state) {
      throw new Error('Game not found');
    }

    // Handle both old (card) and new (cards) format
    const player = state.players[cognitoId];
    const myCards = player?.cards || (player?.card ? [player.card] : null);

    return {
      gameState: this.sanitizeGameState(state, cognitoId),
      myCards,
      isHost: state.hostId === cognitoId
    };
  }

  /**
   * Update player presence (heartbeat)
   * @param {string} gameCode - Game code
   * @param {string} cognitoId - Player's Cognito ID
   * @returns {Promise<Object>} Active players list
   */
  async updatePresence(gameCode, cognitoId) {
    await this.store.updatePresence(gameCode, cognitoId);

    const state = await this.store.getGameState(gameCode);
    if (!state) {
      throw new Error('Game not found');
    }

    // Get active players (those with recent heartbeats)
    const activePlayers = [];
    for (const [playerId, player] of Object.entries(state.players)) {
      const isPresent = await this.store.isPlayerPresent(gameCode, playerId);
      if (isPresent) {
        activePlayers.push({
          id: playerId,
          name: player.name,
          isHost: player.isHost
        });
      }
    }

    return { activePlayers };
  }

  // ============================================================
  // HELPER METHODS
  // ============================================================

  /**
   * Sanitize game state for client consumption
   * Removes other players' full cards, only shows public info
   * @param {Object} state - Full game state
   * @param {string|null} requesterId - Requesting player's ID
   * @returns {Object} Sanitized state
   */
  sanitizeGameState(state, requesterId) {
    const sanitizedPlayers = {};

    for (const [playerId, player] of Object.entries(state.players)) {
      // Handle both old (card) and new (cards) format
      const playerCards = player.cards || (player.card ? [player.card] : []);

      // Count completed rows across all cards
      let totalCompletedRows = 0;
      for (const card of playerCards) {
        totalCompletedRows += TombalaCardGenerator.countCompletedRows(card, player.marked);
      }

      if (playerId === requesterId) {
        // Show full cards to the requesting player
        sanitizedPlayers[playerId] = {
          name: player.name,
          cards: playerCards,
          marked: player.marked,
          isHost: player.isHost,
          joinOrder: player.joinOrder,
          completedRows: totalCompletedRows
        };
      } else {
        // Hide other players' cards, only show public info
        sanitizedPlayers[playerId] = {
          name: player.name,
          markedCount: player.marked.length,
          cardCount: playerCards.length,
          isHost: player.isHost,
          joinOrder: player.joinOrder,
          completedRows: totalCompletedRows
        };
      }
    }

    return {
      gameCode: state.gameCode,
      hostId: state.hostId,
      status: state.status,
      maxPlayers: state.maxPlayers,
      cardsPerPlayer: state.cardsPerPlayer || 1,
      playerCount: Object.keys(state.players).length,
      players: sanitizedPlayers,
      drawnNumbers: state.drawnNumbers,
      currentNumber: state.currentNumber,
      drawCount: state.drawnNumbers.length,
      remainingNumbers: 90 - state.drawnNumbers.length,
      prizes: state.prizes,
      createdAt: state.createdAt,
      startedAt: state.startedAt,
      completedAt: state.completedAt
    };
  }

  /**
   * Finalize a completed game
   * @param {string} gameCode - Game code
   * @param {Object} finalState - Final game state
   */
  async finalizeGame(gameCode, finalState) {
    // Update all players' stats
    for (const playerId of Object.keys(finalState.players)) {
      await this.store.clearUserActiveGame(playerId);
      await this.incrementGamesPlayed(playerId);
    }

    // Increment host's games hosted count
    await this.incrementGamesHosted(finalState.hostId);

    // Update database with final state
    await this.updateGameFinalState(gameCode, finalState);
  }

  // ============================================================
  // DATABASE OPERATIONS
  // ============================================================

  async saveGameToDatabase(gameCode, hostCognitoId, maxPlayers, cardsPerPlayer = 1) {
    // Note: cardsPerPlayer is stored in Redis, not in PostgreSQL (for historical games)
    const query = `
      INSERT INTO tombala_games (game_code, host_cognito_id, max_players, status)
      VALUES ($1, $2, $3, 'waiting')
      ON CONFLICT (game_code) DO NOTHING
    `;
    await this.pool.query(query, [gameCode, hostCognitoId, maxPlayers]);
  }

  async savePlayerToDatabase(gameCode, cognitoId, cards, joinOrder) {
    const gameIdQuery = 'SELECT id FROM tombala_games WHERE game_code = $1';
    const gameResult = await this.pool.query(gameIdQuery, [gameCode]);

    if (gameResult.rows.length === 0) return;

    // Store all cards as JSON array
    const query = `
      INSERT INTO tombala_players (game_id, cognito_id, card_numbers, join_order)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (game_id, cognito_id) DO UPDATE SET card_numbers = $3
    `;
    await this.pool.query(query, [gameResult.rows[0].id, cognitoId, JSON.stringify(cards), joinOrder]);
  }

  async removePlayerFromDatabase(gameCode, cognitoId) {
    const query = `
      DELETE FROM tombala_players
      WHERE game_id = (SELECT id FROM tombala_games WHERE game_code = $1)
        AND cognito_id = $2
    `;
    await this.pool.query(query, [gameCode, cognitoId]);
  }

  async updateGameStatusInDatabase(gameCode, status) {
    const query = `
      UPDATE tombala_games
      SET status = $2,
          started_at = CASE WHEN $2 = 'in_progress' THEN CURRENT_TIMESTAMP ELSE started_at END,
          completed_at = CASE WHEN $2 IN ('completed', 'cancelled') THEN CURRENT_TIMESTAMP ELSE completed_at END
      WHERE game_code = $1
    `;
    await this.pool.query(query, [gameCode, status]);
  }

  async recordWinInDatabase(gameCode, winnerId, prizeType) {
    const columnMap = {
      cinko: 'cinko_winner_id',
      ikiCinko: 'iki_cinko_winner_id',
      tombala: 'tombala_winner_id'
    };

    const column = columnMap[prizeType];
    const query = `UPDATE tombala_games SET ${column} = $2 WHERE game_code = $1`;
    await this.pool.query(query, [gameCode, winnerId]);

    // Update leaderboard
    const pointsMap = { cinko: 25, ikiCinko: 50, tombala: 100 };
    // Convert camelCase to snake_case: ikiCinko → iki_cinko
    const winsColumn = `${prizeType.replace(/([A-Z])/g, '_$1').toLowerCase()}_wins`;

    const leaderboardQuery = `
      INSERT INTO tombala_leaderboard (cognito_id, ${winsColumn}, total_points, last_played_at)
      VALUES ($1, 1, $2, CURRENT_TIMESTAMP)
      ON CONFLICT (cognito_id) DO UPDATE SET
        ${winsColumn} = tombala_leaderboard.${winsColumn} + 1,
        total_points = tombala_leaderboard.total_points + $2,
        last_played_at = CURRENT_TIMESTAMP
    `;
    await this.pool.query(leaderboardQuery, [winnerId, pointsMap[prizeType]]);
  }

  async updateGameFinalState(gameCode, finalState) {
    const query = `
      UPDATE tombala_games
      SET drawn_numbers = $2,
          total_draws = $3,
          completed_at = CURRENT_TIMESTAMP
      WHERE game_code = $1
    `;
    await this.pool.query(query, [
      gameCode,
      JSON.stringify(finalState.drawnNumbers),
      finalState.drawnNumbers.length
    ]);
  }

  async incrementGamesPlayed(cognitoId) {
    const query = `
      INSERT INTO tombala_leaderboard (cognito_id, games_played, last_played_at)
      VALUES ($1, 1, CURRENT_TIMESTAMP)
      ON CONFLICT (cognito_id) DO UPDATE SET
        games_played = tombala_leaderboard.games_played + 1,
        last_played_at = CURRENT_TIMESTAMP
    `;
    await this.pool.query(query, [cognitoId]);
  }

  async incrementGamesHosted(cognitoId) {
    const query = `
      INSERT INTO tombala_leaderboard (cognito_id, games_hosted, last_played_at)
      VALUES ($1, 1, CURRENT_TIMESTAMP)
      ON CONFLICT (cognito_id) DO UPDATE SET
        games_hosted = tombala_leaderboard.games_hosted + 1,
        last_played_at = CURRENT_TIMESTAMP
    `;
    await this.pool.query(query, [cognitoId]);
  }
}

module.exports = TombalaGameService;
