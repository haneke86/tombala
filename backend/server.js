/**
 * Tombala Game - Standalone Backend Server
 * Created: 2025-01-01
 * Purpose: Minimal Express server for Tombala multiplayer game
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const { createClient } = require('redis');

const TombalaGameService = require('./services/tombala/TombalaGameService');
const TombalaLeaderboardService = require('./services/tombala/TombalaLeaderboardService');

const app = express();
const PORT = process.env.PORT || 4000;

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

// Redis connection
let redisClient = null;

/**
 * Simple auth middleware using JWT or API key
 * For development, accepts any user-id header
 */
const requireAuth = (req, res, next) => {
  const userId = req.headers['x-user-id'];
  const userName = req.headers['x-user-name'] || 'Player';

  if (!userId) {
    return res.status(401).json({
      success: false,
      error: 'Missing x-user-id header'
    });
  }

  req.user = {
    id: userId,
    cognitoId: userId, // For compatibility with existing service code
    displayName: userName
  };
  next();
};

// ============================================================
// TOMBALA GAME ROUTES
// ============================================================

let gameService = null;
let leaderboardService = null;

/**
 * POST /api/tombala/games - Create a new game
 */
app.post('/api/tombala/games', requireAuth, async (req, res) => {
  try {
    const { maxPlayers, cardsPerPlayer } = req.body;
    const result = await gameService.createGame(
      req.user.id,
      req.user.displayName,
      { maxPlayers, cardsPerPlayer }
    );

    res.status(201).json({
      success: true,
      gameCode: result.gameCode,
      gameState: result.gameState,
      myCards: result.myCards
    });
  } catch (error) {
    console.error('[Tombala] Create game error:', error);
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/tombala/games/:gameCode - Get game state
 */
app.get('/api/tombala/games/:gameCode', requireAuth, async (req, res) => {
  try {
    const result = await gameService.getGameState(req.params.gameCode, req.user.id);
    res.json({ success: true, ...result });
  } catch (error) {
    console.error('[Tombala] Get game state error:', error);
    res.status(404).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/tombala/games/:gameCode/join - Join a game
 */
app.post('/api/tombala/games/:gameCode/join', requireAuth, async (req, res) => {
  try {
    const result = await gameService.joinGame(
      req.params.gameCode,
      req.user.id,
      req.user.displayName
    );
    res.json({ success: true, gameState: result.gameState, myCards: result.myCards });
  } catch (error) {
    console.error('[Tombala] Join game error:', error);
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/tombala/games/:gameCode/leave - Leave a game
 */
app.post('/api/tombala/games/:gameCode/leave', requireAuth, async (req, res) => {
  try {
    await gameService.leaveGame(req.params.gameCode, req.user.id);
    res.json({ success: true });
  } catch (error) {
    console.error('[Tombala] Leave game error:', error);
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * DELETE /api/tombala/games/:gameCode - Cancel a game (host only)
 */
app.delete('/api/tombala/games/:gameCode', requireAuth, async (req, res) => {
  try {
    await gameService.cancelGame(req.params.gameCode, req.user.id);
    res.json({ success: true });
  } catch (error) {
    console.error('[Tombala] Cancel game error:', error);
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/tombala/games/:gameCode/start - Start the game (host only)
 */
app.post('/api/tombala/games/:gameCode/start', requireAuth, async (req, res) => {
  try {
    const result = await gameService.startGame(req.params.gameCode, req.user.id);
    res.json({ success: true, gameState: result.gameState });
  } catch (error) {
    console.error('[Tombala] Start game error:', error);
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/tombala/games/:gameCode/draw - Draw next number (host only)
 */
app.post('/api/tombala/games/:gameCode/draw', requireAuth, async (req, res) => {
  try {
    const result = await gameService.drawNumber(req.params.gameCode, req.user.id);
    res.json({ success: true, drawnNumber: result.drawnNumber, gameState: result.gameState });
  } catch (error) {
    console.error('[Tombala] Draw number error:', error);
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/tombala/games/:gameCode/mark - Mark a number on card
 */
app.post('/api/tombala/games/:gameCode/mark', requireAuth, async (req, res) => {
  try {
    const { cardIndex, number } = req.body;
    const result = await gameService.markNumber(
      req.params.gameCode,
      req.user.id,
      cardIndex,
      number
    );
    res.json({ success: true, card: result.card });
  } catch (error) {
    console.error('[Tombala] Mark number error:', error);
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/tombala/games/:gameCode/claim - Claim a prize
 */
app.post('/api/tombala/games/:gameCode/claim', requireAuth, async (req, res) => {
  try {
    const { cardIndex, prizeType } = req.body;
    const result = await gameService.claimPrize(
      req.params.gameCode,
      req.user.id,
      cardIndex,
      prizeType
    );
    res.json({ success: true, prize: result.prize, gameState: result.gameState });
  } catch (error) {
    console.error('[Tombala] Claim prize error:', error);
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/tombala/games/:gameCode/heartbeat - Player presence
 */
app.post('/api/tombala/games/:gameCode/heartbeat', requireAuth, async (req, res) => {
  try {
    await gameService.playerHeartbeat(req.params.gameCode, req.user.id);
    res.json({ success: true });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/tombala/me/active-game - Check for active game
 */
app.get('/api/tombala/me/active-game', requireAuth, async (req, res) => {
  try {
    const activeGame = await gameService.getActiveGame(req.user.id);
    res.json({ success: true, activeGame });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/tombala/leaderboard - Get top players
 */
app.get('/api/tombala/leaderboard', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    const leaderboard = await leaderboardService.getLeaderboard(limit);
    res.json({ success: true, leaderboard });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/tombala/me/stats - Get current user stats
 */
app.get('/api/tombala/me/stats', requireAuth, async (req, res) => {
  try {
    const stats = await leaderboardService.getPlayerStats(req.user.id);
    res.json({ success: true, stats });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/tombala/me/games - Get recent games
 */
app.get('/api/tombala/me/games', requireAuth, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    const games = await leaderboardService.getRecentGames(req.user.id, limit);
    res.json({ success: true, games });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'tombala-backend' });
});

// ============================================================
// SERVER STARTUP
// ============================================================

async function startServer() {
  try {
    // Test database connection
    await pool.query('SELECT NOW()');
    console.log('[Tombala] Database connected');

    // Connect to Redis
    redisClient = createClient({
      url: process.env.REDIS_URL || 'redis://localhost:6379'
    });

    redisClient.on('error', (err) => console.error('[Tombala] Redis error:', err));
    await redisClient.connect();
    console.log('[Tombala] Redis connected');

    // Create a Redis service wrapper compatible with existing code
    const redisService = {
      client: redisClient,
      async get(key) {
        const value = await redisClient.get(key);
        return value ? JSON.parse(value) : null;
      },
      async set(key, value, ttl = 3600) {
        await redisClient.setEx(key, ttl, JSON.stringify(value));
      },
      async del(key) {
        await redisClient.del(key);
      },
      async keys(pattern) {
        return redisClient.keys(pattern);
      },
      async exists(key) {
        return (await redisClient.exists(key)) === 1;
      },
      async setNX(key, value, ttl = 3600) {
        const result = await redisClient.setNX(key, JSON.stringify(value));
        if (result && ttl) {
          await redisClient.expire(key, ttl);
        }
        return result;
      },
      async expire(key, seconds) {
        await redisClient.expire(key, seconds);
      }
    };

    // Initialize services
    gameService = new TombalaGameService(pool, redisService);
    leaderboardService = new TombalaLeaderboardService(pool);

    // Start server
    app.listen(PORT, () => {
      console.log(`[Tombala] Server running on port ${PORT}`);
    });

  } catch (error) {
    console.error('[Tombala] Startup error:', error);
    process.exit(1);
  }
}

startServer();
