-- Migration: Create Tombala game tables
-- Created: 2025-12-31
-- Purpose: Persistent storage for Tombala game history and leaderboards

-- ============================================================
-- TOMBALA GAMES TABLE (Historical records)
-- ============================================================
CREATE TABLE IF NOT EXISTS tombala_games (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    game_code VARCHAR(6) NOT NULL UNIQUE,
    host_cognito_id VARCHAR(255) NOT NULL REFERENCES auth_users(cognito_id),

    -- Game configuration
    max_players INTEGER NOT NULL DEFAULT 6 CHECK (max_players >= 2 AND max_players <= 6),

    -- Game state
    status VARCHAR(20) NOT NULL DEFAULT 'waiting'
        CHECK (status IN ('waiting', 'in_progress', 'completed', 'cancelled')),
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,

    -- Results (populated on completion)
    cinko_winner_id VARCHAR(255) REFERENCES auth_users(cognito_id),
    iki_cinko_winner_id VARCHAR(255) REFERENCES auth_users(cognito_id),
    tombala_winner_id VARCHAR(255) REFERENCES auth_users(cognito_id),

    -- Drawn numbers (stored as JSON array)
    drawn_numbers JSONB DEFAULT '[]'::jsonb,
    total_draws INTEGER DEFAULT 0,

    -- Metadata
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT valid_dates CHECK (completed_at IS NULL OR started_at <= completed_at)
);

-- Indexes for tombala_games
CREATE INDEX IF NOT EXISTS idx_tombala_games_host ON tombala_games(host_cognito_id);
CREATE INDEX IF NOT EXISTS idx_tombala_games_status ON tombala_games(status);
CREATE INDEX IF NOT EXISTS idx_tombala_games_code ON tombala_games(game_code);
CREATE INDEX IF NOT EXISTS idx_tombala_games_created ON tombala_games(created_at DESC);

-- ============================================================
-- TOMBALA PLAYERS TABLE (Players per game)
-- ============================================================
CREATE TABLE IF NOT EXISTS tombala_players (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    game_id UUID NOT NULL REFERENCES tombala_games(id) ON DELETE CASCADE,
    cognito_id VARCHAR(255) NOT NULL REFERENCES auth_users(cognito_id),

    -- Player's card (15 numbers stored as JSON array of 3 rows)
    card_numbers JSONB NOT NULL,

    -- Marked numbers (subset of drawn numbers that match card)
    marked_numbers JSONB DEFAULT '[]'::jsonb,

    -- Join order
    join_order INTEGER NOT NULL,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    -- Ensure unique player per game
    CONSTRAINT unique_player_per_game UNIQUE (game_id, cognito_id)
);

-- Indexes for tombala_players
CREATE INDEX IF NOT EXISTS idx_tombala_players_game ON tombala_players(game_id);
CREATE INDEX IF NOT EXISTS idx_tombala_players_user ON tombala_players(cognito_id);

-- ============================================================
-- TOMBALA LEADERBOARD TABLE (Aggregated scores)
-- ============================================================
CREATE TABLE IF NOT EXISTS tombala_leaderboard (
    cognito_id VARCHAR(255) PRIMARY KEY REFERENCES auth_users(cognito_id),

    -- Win counts
    tombala_wins INTEGER NOT NULL DEFAULT 0,
    iki_cinko_wins INTEGER NOT NULL DEFAULT 0,
    cinko_wins INTEGER NOT NULL DEFAULT 0,

    -- Points (Tombala=100, Iki Cinko=50, Cinko=25)
    total_points INTEGER NOT NULL DEFAULT 0,

    -- Statistics
    games_played INTEGER NOT NULL DEFAULT 0,
    games_hosted INTEGER NOT NULL DEFAULT 0,

    -- Timestamps
    first_played_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_played_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    -- Cached user info for display
    display_name VARCHAR(100)
);

-- Indexes for tombala_leaderboard
CREATE INDEX IF NOT EXISTS idx_tombala_leaderboard_points ON tombala_leaderboard(total_points DESC);
CREATE INDEX IF NOT EXISTS idx_tombala_leaderboard_wins ON tombala_leaderboard(tombala_wins DESC);

-- ============================================================
-- TRIGGER: Update timestamps
-- ============================================================
CREATE OR REPLACE FUNCTION update_tombala_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tombala_games_updated ON tombala_games;
CREATE TRIGGER tombala_games_updated
    BEFORE UPDATE ON tombala_games
    FOR EACH ROW
    EXECUTE FUNCTION update_tombala_timestamp();
