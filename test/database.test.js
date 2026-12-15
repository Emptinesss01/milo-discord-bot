const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createDatabase } = require('../database/database');

test('creates a persistent SQLite database and initializes its schema version', (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'milo-test-'));
  const databasePath = path.join(directory, 'milo.sqlite');
  const database = createDatabase(databasePath);

  t.after(() => {
    database.close();
    fs.rmSync(directory, { recursive: true, force: true });
  });

  assert.equal(database.prepare('SELECT 1 AS ready').get().ready, 1);
  assert.equal(database.prepare('SELECT version FROM schema_migrations').get().version, 1);
  assert.equal(fs.existsSync(databasePath), true);
});
