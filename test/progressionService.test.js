const assert = require('node:assert/strict');
const test = require('node:test');
const { createDatabase } = require('../database/database');
const {
  DAILY_REWARD_POINTS,
  getProfile,
  claimDailyReward,
  recordGameResult,
  getServerLeaderboard
} = require('../services/progressionService');

function createTestDatabase(t) {
  const database = createDatabase(':memory:');
  t.after(() => database.close());
  return database;
}

test('game results persist profile totals, per-game statistics, and match history', (t) => {
  const database = createTestDatabase(t);

  const firstReward = recordGameResult(database, {
    userId: 'player-1',
    username: 'ArcadeFan',
    game: 'rps',
    outcome: 'win',
    now: new Date('2026-12-15T10:00:00.000Z')
  });
  const secondReward = recordGameResult(database, {
    userId: 'player-1',
    username: 'ArcadeFan Updated',
    game: 'guess',
    outcome: 'loss',
    now: new Date('2026-12-15T10:05:00.000Z')
  });
  recordGameResult(database, {
    userId: 'player-1',
    username: 'ArcadeFan Updated',
    game: 'rps',
    outcome: 'loss'
  });

  assert.deepEqual(firstReward, {
    pointsAwarded: 15,
    winBonus: 10,
    totalPoints: 15,
    serverPoints: null
  });
  assert.deepEqual(secondReward, {
    pointsAwarded: 5,
    winBonus: 0,
    totalPoints: 20,
    serverPoints: null
  });

  const profile = getProfile(database, { userId: 'player-1', username: 'CurrentName' });
  assert.deepEqual(profile, {
    username: 'CurrentName',
    total_points: 25,
    games_played: 3,
    wins: 1,
    losses: 2,
    favorite_game: 'rps',
    favoriteGame: 'Rock Paper Scissors'
  });
  assert.equal(database.prepare('SELECT COUNT(*) AS count FROM match_history').get().count, 3);

  const stats = database.prepare(`
    SELECT games_played, wins, losses
    FROM game_statistics
    WHERE user_id = ? AND game_name = ?
  `).get('player-1', 'rps');
  assert.deepEqual({ ...stats }, { games_played: 2, wins: 1, losses: 1 });
});

test('daily reward is awarded once per UTC date and can be claimed the next day', (t) => {
  const database = createTestDatabase(t);

  const firstClaim = claimDailyReward(database, {
    userId: 'player-2',
    username: 'DailyPlayer',
    now: new Date('2026-12-15T23:59:59.000Z')
  });
  const duplicateClaim = claimDailyReward(database, {
    userId: 'player-2',
    username: 'DailyPlayer',
    now: new Date('2026-12-15T23:59:59.999Z')
  });
  const nextDayClaim = claimDailyReward(database, {
    userId: 'player-2',
    username: 'DailyPlayer',
    now: new Date('2026-12-16T00:00:00.000Z')
  });

  assert.equal(firstClaim.claimed, true);
  assert.equal(firstClaim.pointsAwarded, DAILY_REWARD_POINTS);
  assert.equal(duplicateClaim.claimed, false);
  assert.equal(duplicateClaim.totalPoints, DAILY_REWARD_POINTS);
  assert.equal(nextDayClaim.claimed, true);
  assert.equal(nextDayClaim.totalPoints, DAILY_REWARD_POINTS * 2);
  assert.equal(database.prepare('SELECT COUNT(*) AS count FROM daily_rewards').get().count, 2);
});

test('profile defaults are populated for new players and invalid game results do not persist', (t) => {
  const database = createTestDatabase(t);

  assert.throws(() => recordGameResult(database, {
    userId: 'player-3',
    username: 'NewPlayer',
    game: 'not-a-game',
    outcome: 'win'
  }), /supported Milo game/);

  const profile = getProfile(database, { userId: 'player-3', username: 'NewPlayer' });
  assert.deepEqual(profile, {
    username: 'NewPlayer',
    total_points: 0,
    games_played: 0,
    wins: 0,
    losses: 0,
    favorite_game: null,
    favoriteGame: 'None yet'
  });
  assert.equal(database.prepare('SELECT COUNT(*) AS count FROM match_history').get().count, 0);
});

test('leaderboards include only points earned in their server and rank highest points first', (t) => {
  const database = createTestDatabase(t);

  recordGameResult(database, {
    userId: 'player-a',
    username: 'Alpha',
    game: 'trivia',
    outcome: 'win',
    serverId: 'server-one'
  });
  recordGameResult(database, {
    userId: 'player-b',
    username: 'Bravo',
    game: 'guess',
    outcome: 'loss',
    serverId: 'server-one'
  });
  recordGameResult(database, {
    userId: 'player-a',
    username: 'Alpha',
    game: 'rps',
    outcome: 'loss',
    serverId: 'server-two'
  });

  const firstServer = getServerLeaderboard(database, 'server-one');
  assert.deepEqual(firstServer.map((player) => [player.user_id, player.points]), [
    ['player-a', 15],
    ['player-b', 5]
  ]);
  assert.deepEqual(getServerLeaderboard(database, 'server-two').map((player) => player.points), [5]);
  assert.deepEqual(getServerLeaderboard(database, 'empty-server'), []);
  assert.throws(() => getServerLeaderboard(database, 'server-one', 0), RangeError);
});

test('daily reward points count toward the server leaderboard when claimed in a server', (t) => {
  const database = createTestDatabase(t);
  database.prepare(`
    INSERT INTO server_settings (server_id, daily_reward_points)
    VALUES (?, ?)
  `).run('server-daily', 30);

  const claim = claimDailyReward(database, {
    userId: 'daily-user',
    username: 'DailyPlayer',
    serverId: 'server-daily',
    now: new Date('2026-12-15T12:00:00.000Z')
  });

  assert.equal(claim.pointsAwarded, 30);
  assert.equal(claim.totalPoints, 30);
  assert.equal(claim.serverPoints, 30);
  assert.deepEqual(getServerLeaderboard(database, 'server-daily').map((player) => player.points), [30]);
});
