const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createDatabase } = require('../database/database');

test('creates a persistent SQLite database and initializes progression tables', (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'milo-test-'));
  const databasePath = path.join(directory, 'milo.sqlite');
  const database = createDatabase(databasePath);

  t.after(() => {
    database.close();
    fs.rmSync(directory, { recursive: true, force: true });
  });

  assert.equal(database.prepare('SELECT 1 AS ready').get().ready, 1);
  assert.equal(database.prepare('SELECT MAX(version) AS version FROM schema_migrations').get().version, 3);
  for (const table of [
    'players',
    'game_statistics',
    'match_history',
    'daily_rewards',
    'server_settings',
    'server_player_points'
  ]) {
    assert.ok(database.prepare('SELECT name FROM sqlite_master WHERE type = ? AND name = ?')
      .get('table', table));
  }
  assert.equal(fs.existsSync(databasePath), true);
});

test('upgrades an existing database while preserving player progress', (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'milo-migration-test-'));
  const databasePath = path.join(directory, 'milo.sqlite');
  const previousDatabase = createDatabase(databasePath);

  previousDatabase.prepare(`
    INSERT INTO players (user_id, username, total_points, games_played, wins, losses)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run('returning-player', 'ArcadeFan', 75, 12, 8, 4);
  previousDatabase.exec(`
    DROP TABLE server_player_points;
    DROP TABLE server_settings;
    DELETE FROM schema_migrations WHERE version = 3;
  `);
  previousDatabase.close();

  const migratedDatabase = createDatabase(databasePath);
  t.after(() => {
    migratedDatabase.close();
    fs.rmSync(directory, { recursive: true, force: true });
  });

  const player = migratedDatabase.prepare(`
    SELECT username, total_points, games_played, wins, losses
    FROM players
    WHERE user_id = ?
  `).get('returning-player');
  assert.deepEqual({ ...player }, {
    username: 'ArcadeFan',
    total_points: 75,
    games_played: 12,
    wins: 8,
    losses: 4
  });
  assert.equal(
    migratedDatabase.prepare('SELECT MAX(version) AS version FROM schema_migrations').get().version,
    3
  );
  assert.ok(migratedDatabase.prepare(`
    SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'server_player_points'
  `).get());
});
