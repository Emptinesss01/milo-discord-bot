const { runInTransaction } = require('../database/database');

const GAME_LABELS = {
  rps: 'Rock Paper Scissors',
  guess: 'Number Guessing',
  trivia: 'Trivia Challenge'
};
const POINTS_PER_GAME = 5;
const WIN_BONUS = 10;
const DAILY_REWARD_POINTS = 25;

function validatePlayer(userId, username) {
  if (typeof userId !== 'string' || userId.length === 0) {
    throw new TypeError('A Discord user ID is required.');
  }

  if (typeof username !== 'string' || username.length === 0) {
    throw new TypeError('A Discord username is required.');
  }
}

function ensurePlayer(database, userId, username) {
  database.prepare(`
    INSERT INTO players (user_id, username)
    VALUES (?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      username = excluded.username,
      updated_at = CURRENT_TIMESTAMP
  `).run(userId, username);
}

function getPlayerPoints(database, userId) {
  return database.prepare('SELECT total_points FROM players WHERE user_id = ?').get(userId).total_points;
}

function recordGameResult(database, { userId, username, game, outcome, now = new Date() }) {
  validatePlayer(userId, username);

  if (!Object.hasOwn(GAME_LABELS, game)) {
    throw new RangeError('Choose a supported Milo game.');
  }

  if (outcome !== 'win' && outcome !== 'loss') {
    throw new RangeError('A completed game outcome must be a win or loss.');
  }

  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    throw new TypeError('The game result timestamp must be a valid Date.');
  }

  const winBonus = outcome === 'win' ? WIN_BONUS : 0;
  const pointsAwarded = POINTS_PER_GAME + winBonus;

  return runInTransaction(database, () => {
    ensurePlayer(database, userId, username);

    database.prepare(`
      UPDATE players
      SET total_points = total_points + ?,
          games_played = games_played + 1,
          wins = wins + ?,
          losses = losses + ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ?
    `).run(pointsAwarded, outcome === 'win' ? 1 : 0, outcome === 'loss' ? 1 : 0, userId);

    database.prepare(`
      INSERT INTO game_statistics (user_id, game_name, games_played, wins, losses)
      VALUES (?, ?, 1, ?, ?)
      ON CONFLICT(user_id, game_name) DO UPDATE SET
        games_played = games_played + 1,
        wins = wins + excluded.wins,
        losses = losses + excluded.losses
    `).run(userId, game, outcome === 'win' ? 1 : 0, outcome === 'loss' ? 1 : 0);

    database.prepare(`
      INSERT INTO match_history (user_id, game_name, outcome, points_awarded, played_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(userId, game, outcome, pointsAwarded, now.toISOString());

    return {
      pointsAwarded,
      winBonus,
      totalPoints: getPlayerPoints(database, userId)
    };
  });
}

function claimDailyReward(database, { userId, username, now = new Date() }) {
  validatePlayer(userId, username);

  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    throw new TypeError('The daily reward timestamp must be a valid Date.');
  }

  const claimedAt = now.toISOString();
  const claimDate = claimedAt.slice(0, 10);

  return runInTransaction(database, () => {
    ensurePlayer(database, userId, username);

    const claim = database.prepare(`
      INSERT OR IGNORE INTO daily_rewards (user_id, claim_date, points_awarded, claimed_at)
      VALUES (?, ?, ?, ?)
    `).run(userId, claimDate, DAILY_REWARD_POINTS, claimedAt);

    if (claim.changes === 0) {
      return {
        claimed: false,
        pointsAwarded: 0,
        totalPoints: getPlayerPoints(database, userId)
      };
    }

    database.prepare(`
      UPDATE players
      SET total_points = total_points + ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ?
    `).run(DAILY_REWARD_POINTS, userId);

    return {
      claimed: true,
      pointsAwarded: DAILY_REWARD_POINTS,
      totalPoints: getPlayerPoints(database, userId)
    };
  });
}

function getProfile(database, { userId, username }) {
  validatePlayer(userId, username);

  return runInTransaction(database, () => {
    ensurePlayer(database, userId, username);
    const profile = database.prepare(`
      SELECT
        players.username,
        players.total_points,
        players.games_played,
        players.wins,
        players.losses,
        (
          SELECT game_name
          FROM game_statistics
          WHERE game_statistics.user_id = players.user_id
          ORDER BY games_played DESC, game_name ASC
          LIMIT 1
        ) AS favorite_game
      FROM players
      WHERE players.user_id = ?
    `).get(userId);

    return {
      ...profile,
      favoriteGame: GAME_LABELS[profile.favorite_game] || 'None yet'
    };
  });
}

module.exports = {
  DAILY_REWARD_POINTS,
  GAME_LABELS,
  POINTS_PER_GAME,
  WIN_BONUS,
  claimDailyReward,
  getProfile,
  recordGameResult
};
