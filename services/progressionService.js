const { runInTransaction } = require('../database/database');

const GAME_LABELS = {
  rps: 'Rock Paper Scissors',
  guess: 'Number Guessing',
  trivia: 'Trivia Challenge'
};
const POINTS_PER_GAME = 5;
const WIN_BONUS = 10;
const DAILY_REWARD_POINTS = 25;
const DEFAULT_LEADERBOARD_LIMIT = 10;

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

function validateServerId(serverId) {
  if (typeof serverId !== 'string' || serverId.length === 0) {
    throw new TypeError('A Discord server ID is required.');
  }
}

function ensureServer(database, serverId) {
  validateServerId(serverId);
  database.prepare('INSERT OR IGNORE INTO server_settings (server_id) VALUES (?)').run(serverId);
}

function addServerPoints(database, serverId, userId, points) {
  if (!serverId) {
    return null;
  }

  ensureServer(database, serverId);
  database.prepare(`
    INSERT INTO server_player_points (server_id, user_id, points)
    VALUES (?, ?, ?)
    ON CONFLICT(server_id, user_id) DO UPDATE SET
      points = points + excluded.points,
      updated_at = CURRENT_TIMESTAMP
  `).run(serverId, userId, points);

  return database.prepare(`
    SELECT points
    FROM server_player_points
    WHERE server_id = ? AND user_id = ?
  `).get(serverId, userId).points;
}

function getPlayerPoints(database, userId) {
  return database.prepare('SELECT total_points FROM players WHERE user_id = ?').get(userId).total_points;
}

function recordGameResult(database, {
  userId,
  username,
  game,
  outcome,
  serverId = null,
  now = new Date()
}) {
  validatePlayer(userId, username);
  if (serverId !== null) {
    validateServerId(serverId);
  }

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

    const serverPoints = addServerPoints(database, serverId, userId, pointsAwarded);

    return {
      pointsAwarded,
      winBonus,
      totalPoints: getPlayerPoints(database, userId),
      serverPoints
    };
  });
}

function claimDailyReward(database, {
  userId,
  username,
  serverId = null,
  now = new Date()
}) {
  validatePlayer(userId, username);
  if (serverId !== null) {
    validateServerId(serverId);
  }

  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    throw new TypeError('The daily reward timestamp must be a valid Date.');
  }

  const claimedAt = now.toISOString();
  const claimDate = claimedAt.slice(0, 10);

  return runInTransaction(database, () => {
    ensurePlayer(database, userId, username);
    if (serverId) {
      ensureServer(database, serverId);
    }

    const rewardPoints = serverId
      ? database.prepare('SELECT daily_reward_points FROM server_settings WHERE server_id = ?')
        .get(serverId).daily_reward_points
      : DAILY_REWARD_POINTS;

    const claim = database.prepare(`
      INSERT OR IGNORE INTO daily_rewards (user_id, claim_date, points_awarded, claimed_at)
      VALUES (?, ?, ?, ?)
    `).run(userId, claimDate, rewardPoints, claimedAt);

    if (claim.changes === 0) {
      return {
        claimed: false,
        pointsAwarded: 0,
        totalPoints: getPlayerPoints(database, userId),
        serverPoints: serverId
          ? database.prepare(`
            SELECT points FROM server_player_points
            WHERE server_id = ? AND user_id = ?
          `).get(serverId, userId)?.points || 0
          : null
      };
    }

    database.prepare(`
      UPDATE players
      SET total_points = total_points + ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ?
    `).run(rewardPoints, userId);

    const serverPoints = addServerPoints(database, serverId, userId, rewardPoints);

    return {
      claimed: true,
      pointsAwarded: rewardPoints,
      totalPoints: getPlayerPoints(database, userId),
      serverPoints
    };
  });
}

function getServerLeaderboard(database, serverId, limit = DEFAULT_LEADERBOARD_LIMIT) {
  validateServerId(serverId);

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new RangeError('Leaderboard limit must be a whole number between 1 and 100.');
  }

  return database.prepare(`
    SELECT server_player_points.user_id, players.username, server_player_points.points
    FROM server_player_points
    JOIN players ON players.user_id = server_player_points.user_id
    WHERE server_player_points.server_id = ?
    ORDER BY server_player_points.points DESC, players.username COLLATE NOCASE ASC,
      server_player_points.user_id ASC
    LIMIT ?
  `).all(serverId, limit);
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
  DEFAULT_LEADERBOARD_LIMIT,
  GAME_LABELS,
  POINTS_PER_GAME,
  WIN_BONUS,
  claimDailyReward,
  getProfile,
  getServerLeaderboard,
  recordGameResult
};
