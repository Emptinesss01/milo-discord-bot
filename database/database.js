const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

function runInTransaction(database, operation) {
  database.exec('BEGIN IMMEDIATE');

  try {
    const result = operation();
    database.exec('COMMIT');
    return result;
  } catch (error) {
    try {
      database.exec('ROLLBACK');
    } catch (rollbackError) {
      console.error('Unable to roll back SQLite transaction:', rollbackError);
    }

    throw error;
  }
}

function createDatabase(databasePath) {
  if (databasePath !== ':memory:') {
    fs.mkdirSync(path.dirname(databasePath), { recursive: true });
  }

  const database = new DatabaseSync(databasePath);

  database.exec('PRAGMA journal_mode = WAL');
  database.exec('PRAGMA foreign_keys = ON');
  database.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  database.prepare('INSERT OR IGNORE INTO schema_migrations (version) VALUES (?)').run(1);

  runInTransaction(database, () => {
    database.exec(`
      CREATE TABLE IF NOT EXISTS players (
        user_id TEXT PRIMARY KEY,
        username TEXT NOT NULL,
        total_points INTEGER NOT NULL DEFAULT 0 CHECK (total_points >= 0),
        games_played INTEGER NOT NULL DEFAULT 0 CHECK (games_played >= 0),
        wins INTEGER NOT NULL DEFAULT 0 CHECK (wins >= 0),
        losses INTEGER NOT NULL DEFAULT 0 CHECK (losses >= 0),
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS game_statistics (
        user_id TEXT NOT NULL REFERENCES players(user_id) ON DELETE CASCADE,
        game_name TEXT NOT NULL CHECK (game_name IN ('rps', 'guess', 'trivia')),
        games_played INTEGER NOT NULL DEFAULT 0 CHECK (games_played >= 0),
        wins INTEGER NOT NULL DEFAULT 0 CHECK (wins >= 0),
        losses INTEGER NOT NULL DEFAULT 0 CHECK (losses >= 0),
        PRIMARY KEY (user_id, game_name)
      );

      CREATE TABLE IF NOT EXISTS match_history (
        id INTEGER PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES players(user_id) ON DELETE CASCADE,
        game_name TEXT NOT NULL CHECK (game_name IN ('rps', 'guess', 'trivia')),
        outcome TEXT NOT NULL CHECK (outcome IN ('win', 'loss')),
        points_awarded INTEGER NOT NULL CHECK (points_awarded >= 0),
        played_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS match_history_player_date
        ON match_history (user_id, played_at DESC);

      CREATE TABLE IF NOT EXISTS daily_rewards (
        user_id TEXT NOT NULL REFERENCES players(user_id) ON DELETE CASCADE,
        claim_date TEXT NOT NULL,
        points_awarded INTEGER NOT NULL CHECK (points_awarded > 0),
        claimed_at TEXT NOT NULL,
        PRIMARY KEY (user_id, claim_date)
      );
    `);
    database.prepare('INSERT OR IGNORE INTO schema_migrations (version) VALUES (?)').run(2);

    database.exec(`
      CREATE TABLE IF NOT EXISTS server_settings (
        server_id TEXT PRIMARY KEY,
        daily_reward_points INTEGER NOT NULL DEFAULT 25 CHECK (daily_reward_points > 0),
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS server_player_points (
        server_id TEXT NOT NULL REFERENCES server_settings(server_id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES players(user_id) ON DELETE CASCADE,
        points INTEGER NOT NULL DEFAULT 0 CHECK (points >= 0),
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (server_id, user_id)
      );

      CREATE INDEX IF NOT EXISTS server_player_points_leaderboard
        ON server_player_points (server_id, points DESC, user_id ASC);
    `);
    database.prepare('INSERT OR IGNORE INTO schema_migrations (version) VALUES (?)').run(3);
  });

  return database;
}

module.exports = { createDatabase, runInTransaction };
