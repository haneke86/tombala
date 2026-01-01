/**
 * Tombala Game API Routes
 * Created: 2025-12-31
 * Purpose: REST API endpoints for Tombala multiplayer game
 */

const express = require('express');
const router = express.Router();
const { requireCognitoAuth } = require('../middleware/cognitoAuth');
const TombalaGameService = require('../services/tombala/TombalaGameService');
const TombalaLeaderboardService = require('../services/tombala/TombalaLeaderboardService');

/**
 * Initialize services with dependencies
 * @param {Object} pool - PostgreSQL connection pool
 * @param {Object} redisService - Redis cache service
 * @returns {express.Router}
 */
function createTombalaRouter(pool, redisService) {
  const gameService = new TombalaGameService(pool, redisService);
  const leaderboardService = new TombalaLeaderboardService(pool);

  // ============================================================
  // GAME MANAGEMENT ENDPOINTS
  // ============================================================

  /**
   * POST /api/tombala/games
   * Create a new game
   */
  router.post('/games', requireCognitoAuth, async (req, res) => {
    try {
      const { maxPlayers, cardsPerPlayer } = req.body;
      const cognitoId = req.user.cognitoId;

      // Get display name from user profile or use default
      const profileQuery = 'SELECT name FROM user_profiles WHERE cognito_id = $1';
      const profileResult = await pool.query(profileQuery, [cognitoId]);
      const displayName = profileResult.rows[0]?.name || 'Host';

      const result = await gameService.createGame(cognitoId, displayName, { maxPlayers, cardsPerPlayer });

      res.status(201).json({
        success: true,
        gameCode: result.gameCode,
        gameState: result.gameState,
        myCards: result.myCards
      });
    } catch (error) {
      console.error('[Tombala] Create game error:', error);
      res.status(400).json({
        success: false,
        error: error.message
      });
    }
  });

  /**
   * GET /api/tombala/games/:gameCode
   * Get current game state (polling endpoint)
   */
  router.get('/games/:gameCode', requireCognitoAuth, async (req, res) => {
    try {
      const { gameCode } = req.params;
      const cognitoId = req.user.cognitoId;

      const result = await gameService.getGameState(gameCode, cognitoId);

      res.json({
        success: true,
        ...result
      });
    } catch (error) {
      console.error('[Tombala] Get game state error:', error);
      res.status(404).json({
        success: false,
        error: error.message
      });
    }
  });

  /**
   * POST /api/tombala/games/:gameCode/join
   * Join an existing game
   */
  router.post('/games/:gameCode/join', requireCognitoAuth, async (req, res) => {
    try {
      const { gameCode } = req.params;
      const cognitoId = req.user.cognitoId;

      // Get display name
      const profileQuery = 'SELECT name FROM user_profiles WHERE cognito_id = $1';
      const profileResult = await pool.query(profileQuery, [cognitoId]);
      const displayName = profileResult.rows[0]?.name || 'Player';

      const result = await gameService.joinGame(gameCode, cognitoId, displayName);

      res.json({
        success: true,
        gameState: result.gameState,
        myCards: result.myCards
      });
    } catch (error) {
      console.error('[Tombala] Join game error:', error);
      res.status(400).json({
        success: false,
        error: error.message
      });
    }
  });

  /**
   * POST /api/tombala/games/:gameCode/leave
   * Leave a game
   */
  router.post('/games/:gameCode/leave', requireCognitoAuth, async (req, res) => {
    try {
      const { gameCode } = req.params;
      const cognitoId = req.user.cognitoId;

      const result = await gameService.leaveGame(gameCode, cognitoId);

      res.json({
        success: true,
        ...result
      });
    } catch (error) {
      console.error('[Tombala] Leave game error:', error);
      res.status(400).json({
        success: false,
        error: error.message
      });
    }
  });

  /**
   * DELETE /api/tombala/games/:gameCode
   * Cancel a game (host only)
   */
  router.delete('/games/:gameCode', requireCognitoAuth, async (req, res) => {
    try {
      const { gameCode } = req.params;
      const cognitoId = req.user.cognitoId;

      await gameService.cancelGame(gameCode, cognitoId);

      res.json({
        success: true,
        message: 'Game cancelled'
      });
    } catch (error) {
      console.error('[Tombala] Cancel game error:', error);
      res.status(400).json({
        success: false,
        error: error.message
      });
    }
  });

  // ============================================================
  // GAME FLOW ENDPOINTS
  // ============================================================

  /**
   * POST /api/tombala/games/:gameCode/start
   * Start the game (host only)
   */
  router.post('/games/:gameCode/start', requireCognitoAuth, async (req, res) => {
    try {
      const { gameCode } = req.params;
      const cognitoId = req.user.cognitoId;

      const result = await gameService.startGame(gameCode, cognitoId);

      res.json({
        success: true,
        ...result
      });
    } catch (error) {
      console.error('[Tombala] Start game error:', error);
      res.status(400).json({
        success: false,
        error: error.message
      });
    }
  });

  /**
   * POST /api/tombala/games/:gameCode/draw
   * Draw the next number (host only)
   */
  router.post('/games/:gameCode/draw', requireCognitoAuth, async (req, res) => {
    try {
      const { gameCode } = req.params;
      const cognitoId = req.user.cognitoId;

      const result = await gameService.drawNumber(gameCode, cognitoId);

      res.json({
        success: true,
        drawnNumber: result.drawnNumber,
        gameState: result.gameState,
        autoMarks: result.autoMarks
      });
    } catch (error) {
      console.error('[Tombala] Draw number error:', error);
      res.status(400).json({
        success: false,
        error: error.message
      });
    }
  });

  /**
   * POST /api/tombala/games/:gameCode/mark
   * Mark a number on player's card
   */
  router.post('/games/:gameCode/mark', requireCognitoAuth, async (req, res) => {
    try {
      const { gameCode } = req.params;
      const { number } = req.body;
      const cognitoId = req.user.cognitoId;

      if (typeof number !== 'number' || number < 1 || number > 90) {
        return res.status(400).json({
          success: false,
          error: 'Invalid number (must be 1-90)'
        });
      }

      const result = await gameService.markNumber(gameCode, cognitoId, number);

      res.json({
        success: true,
        markedNumbers: result.markedNumbers
      });
    } catch (error) {
      console.error('[Tombala] Mark number error:', error);
      res.status(400).json({
        success: false,
        error: error.message
      });
    }
  });

  /**
   * POST /api/tombala/games/:gameCode/claim
   * Claim a prize
   */
  router.post('/games/:gameCode/claim', requireCognitoAuth, async (req, res) => {
    try {
      const { gameCode } = req.params;
      const { prizeType } = req.body;
      const cognitoId = req.user.cognitoId;

      if (!['cinko', 'ikiCinko', 'tombala'].includes(prizeType)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid prize type'
        });
      }

      const result = await gameService.claimPrize(gameCode, cognitoId, prizeType);

      res.json(result);
    } catch (error) {
      console.error('[Tombala] Claim prize error:', error);
      res.status(400).json({
        success: false,
        error: error.message
      });
    }
  });

  /**
   * POST /api/tombala/games/:gameCode/heartbeat
   * Update player presence
   */
  router.post('/games/:gameCode/heartbeat', requireCognitoAuth, async (req, res) => {
    try {
      const { gameCode } = req.params;
      const cognitoId = req.user.cognitoId;

      const result = await gameService.updatePresence(gameCode, cognitoId);

      res.json({
        success: true,
        activePlayers: result.activePlayers
      });
    } catch (error) {
      console.error('[Tombala] Heartbeat error:', error);
      res.status(400).json({
        success: false,
        error: error.message
      });
    }
  });

  // ============================================================
  // LEADERBOARD ENDPOINTS
  // ============================================================

  /**
   * GET /api/tombala/leaderboard
   * Get top players leaderboard
   */
  router.get('/leaderboard', requireCognitoAuth, async (req, res) => {
    try {
      const { limit, offset, sortBy } = req.query;

      const result = await leaderboardService.getLeaderboard({
        limit: limit ? parseInt(limit, 10) : 20,
        offset: offset ? parseInt(offset, 10) : 0,
        sortBy
      });

      res.json({
        success: true,
        ...result
      });
    } catch (error) {
      console.error('[Tombala] Leaderboard error:', error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  /**
   * GET /api/tombala/me/stats
   * Get current user's statistics
   */
  router.get('/me/stats', requireCognitoAuth, async (req, res) => {
    try {
      const cognitoId = req.user.cognitoId;

      const stats = await leaderboardService.getPlayerStats(cognitoId);

      if (!stats) {
        return res.json({
          success: true,
          stats: {
            rank: null,
            totalPoints: 0,
            wins: { tombala: 0, ikiCinko: 0, cinko: 0, total: 0 },
            gamesPlayed: 0,
            gamesHosted: 0,
            winRate: '0.0'
          }
        });
      }

      res.json({
        success: true,
        stats
      });
    } catch (error) {
      console.error('[Tombala] Get stats error:', error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  /**
   * GET /api/tombala/me/games
   * Get current user's recent games
   */
  router.get('/me/games', requireCognitoAuth, async (req, res) => {
    try {
      const cognitoId = req.user.cognitoId;
      const { limit } = req.query;

      const games = await leaderboardService.getPlayerRecentGames(
        cognitoId,
        limit ? parseInt(limit, 10) : 10
      );

      res.json({
        success: true,
        games
      });
    } catch (error) {
      console.error('[Tombala] Get recent games error:', error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  /**
   * GET /api/tombala/me/active-game
   * Check if user has an active game
   */
  router.get('/me/active-game', requireCognitoAuth, async (req, res) => {
    try {
      const cognitoId = req.user.cognitoId;

      const gameCode = await gameService.store.getUserActiveGame(cognitoId);

      if (!gameCode) {
        return res.json({
          success: true,
          hasActiveGame: false
        });
      }

      // Verify game still exists
      try {
        const state = await gameService.getGameState(gameCode, cognitoId);
        res.json({
          success: true,
          hasActiveGame: true,
          gameCode,
          gameState: state.gameState
        });
      } catch {
        // Game no longer exists, clear the reference
        await gameService.store.clearUserActiveGame(cognitoId);
        res.json({
          success: true,
          hasActiveGame: false
        });
      }
    } catch (error) {
      console.error('[Tombala] Get active game error:', error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  /**
   * GET /api/tombala/stats
   * Get global game statistics
   */
  router.get('/stats', requireCognitoAuth, async (req, res) => {
    try {
      const stats = await leaderboardService.getGlobalStats();

      res.json({
        success: true,
        stats
      });
    } catch (error) {
      console.error('[Tombala] Get global stats error:', error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  return router;
}

module.exports = createTombalaRouter;
