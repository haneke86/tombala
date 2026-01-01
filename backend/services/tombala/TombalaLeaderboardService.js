/**
 * TombalaLeaderboardService - Leaderboard and statistics management
 * Created: 2025-12-31
 * Purpose: Query and update leaderboard data from PostgreSQL
 */

class TombalaLeaderboardService {
  /**
   * @param {Object} pool - PostgreSQL connection pool
   */
  constructor(pool) {
    this.pool = pool;
  }

  /**
   * Get top players leaderboard
   * @param {Object} options - Query options
   * @param {number} options.limit - Max results (default 20)
   * @param {number} options.offset - Offset for pagination (default 0)
   * @param {string} options.sortBy - Sort field (default 'total_points')
   * @returns {Promise<Object>} { leaderboard, total }
   */
  async getLeaderboard(options = {}) {
    const limit = Math.min(100, Math.max(1, options.limit || 20));
    const offset = Math.max(0, options.offset || 0);
    const sortBy = ['total_points', 'tombala_wins', 'games_played'].includes(options.sortBy)
      ? options.sortBy
      : 'total_points';

    // Get total count
    const countQuery = 'SELECT COUNT(*) FROM tombala_leaderboard WHERE games_played > 0';
    const countResult = await this.pool.query(countQuery);
    const total = parseInt(countResult.rows[0].count, 10);

    // Get leaderboard with rank
    const query = `
      SELECT
        l.cognito_id,
        COALESCE(l.display_name, up.name, 'Anonymous') as display_name,
        l.total_points,
        l.tombala_wins,
        l.iki_cinko_wins,
        l.cinko_wins,
        l.games_played,
        l.games_hosted,
        l.last_played_at,
        RANK() OVER (ORDER BY l.${sortBy} DESC) as rank
      FROM tombala_leaderboard l
      LEFT JOIN user_profiles up ON l.cognito_id = up.cognito_id
      WHERE l.games_played > 0
      ORDER BY l.${sortBy} DESC
      LIMIT $1 OFFSET $2
    `;

    const result = await this.pool.query(query, [limit, offset]);

    const leaderboard = result.rows.map(row => ({
      rank: parseInt(row.rank, 10),
      cognitoId: row.cognito_id,
      displayName: row.display_name,
      totalPoints: row.total_points,
      wins: {
        tombala: row.tombala_wins,
        ikiCinko: row.iki_cinko_wins,
        cinko: row.cinko_wins
      },
      gamesPlayed: row.games_played,
      gamesHosted: row.games_hosted,
      lastPlayedAt: row.last_played_at
    }));

    return { leaderboard, total };
  }

  /**
   * Get a player's statistics
   * @param {string} cognitoId - Player's Cognito ID
   * @returns {Promise<Object|null>} Player stats or null if not found
   */
  async getPlayerStats(cognitoId) {
    const query = `
      SELECT
        l.cognito_id,
        COALESCE(l.display_name, up.name, 'Anonymous') as display_name,
        l.total_points,
        l.tombala_wins,
        l.iki_cinko_wins,
        l.cinko_wins,
        l.games_played,
        l.games_hosted,
        l.first_played_at,
        l.last_played_at,
        (
          SELECT COUNT(*) + 1
          FROM tombala_leaderboard sub
          WHERE sub.total_points > l.total_points
        ) as rank
      FROM tombala_leaderboard l
      LEFT JOIN user_profiles up ON l.cognito_id = up.cognito_id
      WHERE l.cognito_id = $1
    `;

    const result = await this.pool.query(query, [cognitoId]);

    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    return {
      cognitoId: row.cognito_id,
      displayName: row.display_name,
      rank: parseInt(row.rank, 10),
      totalPoints: row.total_points,
      wins: {
        tombala: row.tombala_wins,
        ikiCinko: row.iki_cinko_wins,
        cinko: row.cinko_wins,
        total: row.tombala_wins + row.iki_cinko_wins + row.cinko_wins
      },
      gamesPlayed: row.games_played,
      gamesHosted: row.games_hosted,
      winRate: row.games_played > 0
        ? ((row.tombala_wins / row.games_played) * 100).toFixed(1)
        : '0.0',
      firstPlayedAt: row.first_played_at,
      lastPlayedAt: row.last_played_at
    };
  }

  /**
   * Update a player's display name
   * @param {string} cognitoId - Player's Cognito ID
   * @param {string} displayName - New display name
   * @returns {Promise<boolean>}
   */
  async updateDisplayName(cognitoId, displayName) {
    const query = `
      UPDATE tombala_leaderboard
      SET display_name = $2
      WHERE cognito_id = $1
    `;

    const result = await this.pool.query(query, [cognitoId, displayName]);
    return result.rowCount > 0;
  }

  /**
   * Get recent games for a player
   * @param {string} cognitoId - Player's Cognito ID
   * @param {number} limit - Max games to return
   * @returns {Promise<Array>} Recent games
   */
  async getPlayerRecentGames(cognitoId, limit = 10) {
    const query = `
      SELECT
        g.game_code,
        g.status,
        g.created_at,
        g.completed_at,
        g.total_draws,
        g.host_cognito_id = $1 as was_host,
        g.cinko_winner_id = $1 as won_cinko,
        g.iki_cinko_winner_id = $1 as won_iki_cinko,
        g.tombala_winner_id = $1 as won_tombala,
        (SELECT COUNT(*) FROM tombala_players WHERE game_id = g.id) as player_count
      FROM tombala_games g
      JOIN tombala_players p ON g.id = p.game_id
      WHERE p.cognito_id = $1
        AND g.status IN ('completed', 'cancelled')
      ORDER BY g.completed_at DESC
      LIMIT $2
    `;

    const result = await this.pool.query(query, [cognitoId, limit]);

    return result.rows.map(row => ({
      gameCode: row.game_code,
      status: row.status,
      createdAt: row.created_at,
      completedAt: row.completed_at,
      totalDraws: row.total_draws,
      wasHost: row.was_host,
      playerCount: parseInt(row.player_count, 10),
      prizes: {
        cinko: row.won_cinko,
        ikiCinko: row.won_iki_cinko,
        tombala: row.won_tombala
      }
    }));
  }

  /**
   * Get overall game statistics
   * @returns {Promise<Object>} Global stats
   */
  async getGlobalStats() {
    const query = `
      SELECT
        COUNT(*) FILTER (WHERE status = 'completed') as total_completed_games,
        COUNT(*) FILTER (WHERE status = 'in_progress') as active_games,
        COUNT(DISTINCT host_cognito_id) as unique_hosts,
        AVG(total_draws) FILTER (WHERE status = 'completed') as avg_draws_per_game,
        (SELECT COUNT(DISTINCT cognito_id) FROM tombala_players) as total_players
      FROM tombala_games
    `;

    const result = await this.pool.query(query);
    const row = result.rows[0];

    return {
      totalCompletedGames: parseInt(row.total_completed_games, 10) || 0,
      activeGames: parseInt(row.active_games, 10) || 0,
      uniqueHosts: parseInt(row.unique_hosts, 10) || 0,
      avgDrawsPerGame: parseFloat(row.avg_draws_per_game) || 0,
      totalPlayers: parseInt(row.total_players, 10) || 0
    };
  }
}

module.exports = TombalaLeaderboardService;
