const assert = require('node:assert/strict');
const test = require('node:test');
const { createGameSessionLimiter } = require('../utils/gameSessionLimiter');

test('only allows one active game per user and starts cooldown after release', () => {
  let currentTime = 1000;
  const limiter = createGameSessionLimiter({
    cooldownMs: 5000,
    now: () => currentTime
  });

  const first = limiter.acquire('player-1');
  assert.equal(first.acquired, true);
  assert.deepEqual(limiter.acquire('player-1'), { acquired: false, reason: 'active' });

  first.release();
  first.release();
  assert.deepEqual(limiter.acquire('player-1'), {
    acquired: false,
    reason: 'cooldown',
    remainingMs: 5000
  });

  currentTime += 5000;
  const next = limiter.acquire('player-1');
  assert.equal(next.acquired, true);
});

test('tracks users independently and validates limiter inputs', () => {
  const limiter = createGameSessionLimiter({ cooldownMs: 0 });
  const first = limiter.acquire('player-1');
  const second = limiter.acquire('player-2');

  assert.equal(first.acquired, true);
  assert.equal(second.acquired, true);
  assert.throws(() => limiter.acquire(''), /user ID is required/);
  assert.throws(() => createGameSessionLimiter({ cooldownMs: -1 }), RangeError);
});
