const { randomInt } = require('node:crypto');

const MIN_NUMBER = 1;
const MAX_NUMBER = 20;
const MAX_ATTEMPTS = 6;

function createGame(target = randomInt(MIN_NUMBER, MAX_NUMBER + 1)) {
  if (!Number.isInteger(target) || target < MIN_NUMBER || target > MAX_NUMBER) {
    throw new RangeError(`The secret number must be between ${MIN_NUMBER} and ${MAX_NUMBER}.`);
  }

  return {
    target,
    guesses: [],
    status: 'playing'
  };
}

function submitGuess(game, guess) {
  if (game.status !== 'playing') {
    throw new Error('This guessing game is already over.');
  }

  if (!Number.isInteger(guess) || guess < MIN_NUMBER || guess > MAX_NUMBER) {
    throw new RangeError(`Guess a whole number between ${MIN_NUMBER} and ${MAX_NUMBER}.`);
  }

  if (game.guesses.includes(guess)) {
    throw new Error('You already guessed that number.');
  }

  const guesses = [...game.guesses, guess];
  let status = 'playing';
  let hint = guess < game.target ? 'higher' : 'lower';

  if (guess === game.target) {
    status = 'won';
    hint = 'correct';
  } else if (guesses.length === MAX_ATTEMPTS) {
    status = 'lost';
    hint = 'out-of-attempts';
  }

  return { ...game, guesses, status, hint };
}

module.exports = { MAX_ATTEMPTS, MAX_NUMBER, MIN_NUMBER, createGame, submitGuess };
