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
