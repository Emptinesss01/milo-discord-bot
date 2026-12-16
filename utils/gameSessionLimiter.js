function createGameSessionLimiter({ cooldownMs = 10_000, now = Date.now } = {}) {
  if (!Number.isFinite(cooldownMs) || cooldownMs < 0) {
    throw new RangeError('Cooldown duration must be a non-negative number.');
  }

  const sessions = new Map();

  return {
    acquire(userId) {
      if (typeof userId !== 'string' || userId.length === 0) {
        throw new TypeError('A user ID is required to start a game.');
      }

      const currentTime = now();
      for (const [sessionUserId, session] of sessions) {
        if (!session.active && session.availableAt <= currentTime) {
          sessions.delete(sessionUserId);
        }
      }

      const existing = sessions.get(userId);

      if (existing && existing.active) {
        return { acquired: false, reason: 'active' };
      }

      if (existing && existing.availableAt > currentTime) {
        return {
          acquired: false,
          reason: 'cooldown',
          remainingMs: existing.availableAt - currentTime
        };
      }

      sessions.set(userId, { active: true, availableAt: 0 });
      let released = false;

      return {
        acquired: true,
        release() {
          if (released) {
            return;
          }

          released = true;
          sessions.set(userId, {
            active: false,
            availableAt: now() + cooldownMs
          });
        }
      };
    }
  };
}

module.exports = { createGameSessionLimiter };
