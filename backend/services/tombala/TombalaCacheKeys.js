/**
 * TombalaCacheKeys - Redis key builder for Tombala game
 * Created: 2025-12-31
 * Purpose: Centralized key generation for all Tombala Redis operations
 */

class TombalaCacheKeys {
  static PREFIX = 'tombala:';

  /**
   * Sanitize a key component
   * @param {string} value - Value to sanitize
   * @returns {string} Sanitized value
   */
  static sanitize(value) {
    if (value === null || value === undefined) return '';
    return String(value).replace(/[*:?\[\]{}\\]/g, '_').toUpperCase();
  }

  /**
   * Game state key - stores full game state
   * TTL: 1 hour (3600 seconds)
   * @param {string} gameCode - 6-char game code
   * @returns {string} Redis key
   */
  static gameState(gameCode) {
    return `${this.PREFIX}game:${this.sanitize(gameCode)}:state`;
  }

  /**
   * Player presence key - heartbeat tracking
   * TTL: 30 seconds (refreshed by heartbeat)
   * @param {string} gameCode - Game code
   * @param {string} cognitoId - Player's Cognito ID
   * @returns {string} Redis key
   */
  static playerPresence(gameCode, cognitoId) {
    const sanitizedId = this.sanitize(cognitoId).substring(0, 32);
    return `${this.PREFIX}game:${this.sanitize(gameCode)}:presence:${sanitizedId}`;
  }

  /**
   * Draw lock key - atomic lock for number drawing
   * TTL: 5 seconds (prevents double-draws)
   * @param {string} gameCode - Game code
   * @returns {string} Redis key
   */
  static drawLock(gameCode) {
    return `${this.PREFIX}game:${this.sanitize(gameCode)}:draw_lock`;
  }

  /**
   * Game code reservation key - prevents duplicate codes
   * TTL: 5 seconds during generation
   * @param {string} code - Proposed game code
   * @returns {string} Redis key
   */
  static codeReservation(code) {
    return `${this.PREFIX}code_gen:${this.sanitize(code)}`;
  }

  /**
   * User's active game key - tracks which game a user is in
   * TTL: 1 hour (matches game state TTL)
   * @param {string} cognitoId - User's Cognito ID
   * @returns {string} Redis key
   */
  static userActiveGame(cognitoId) {
    const sanitizedId = this.sanitize(cognitoId).substring(0, 32);
    return `${this.PREFIX}user:${sanitizedId}:active_game`;
  }

  /**
   * Pattern for finding all games
   * @returns {string} Redis pattern
   */
  static allGamesPattern() {
    return `${this.PREFIX}game:*:state`;
  }

  /**
   * Pattern for finding all presence keys for a game
   * @param {string} gameCode - Game code
   * @returns {string} Redis pattern
   */
  static gamePresencePattern(gameCode) {
    return `${this.PREFIX}game:${this.sanitize(gameCode)}:presence:*`;
  }

  /**
   * TTL constants (in seconds)
   */
  static TTL = {
    GAME_STATE: 3600,       // 1 hour
    PLAYER_PRESENCE: 30,    // 30 seconds
    DRAW_LOCK: 5,           // 5 seconds
    CODE_RESERVATION: 5     // 5 seconds
  };

  /**
   * TTL constants in milliseconds (for setNX operations)
   */
  static TTL_MS = {
    GAME_STATE: 3600000,       // 1 hour
    PLAYER_PRESENCE: 30000,    // 30 seconds
    DRAW_LOCK: 5000,           // 5 seconds
    CODE_RESERVATION: 5000     // 5 seconds
  };
}

module.exports = TombalaCacheKeys;
