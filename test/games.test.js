const assert = require('node:assert/strict');
const test = require('node:test');
const {
  MAX_ATTEMPTS,
  MAX_NUMBER,
  MIN_NUMBER,
  createGame,
  submitGuess
} = require('../games/numberGuessing');
const { recordRound, resolveRound } = require('../games/rockPaperScissors');
const { QUESTIONS, getRandomQuestion, isCorrectAnswer } = require('../games/trivia');

test('rock paper scissors resolves each matchup and ties', () => {
  assert.equal(resolveRound('rock', 'scissors'), 'win');
  assert.equal(resolveRound('paper', 'rock'), 'win');
  assert.equal(resolveRound('scissors', 'paper'), 'win');
  assert.equal(resolveRound('rock', 'paper'), 'loss');
  assert.equal(resolveRound('scissors', 'scissors'), 'tie');
  assert.throws(() => resolveRound('banana', 'rock'), RangeError);
});

test('rock paper scissors ends when either player reaches two round wins', () => {
  let match = { playerWins: 0, miloWins: 0, winner: null };
  match = recordRound(match, 'win');
  match = recordRound(match, 'tie');
  assert.equal(match.winner, null);
  match = recordRound(match, 'win');
  assert.equal(match.winner, 'player');
  assert.throws(() => recordRound(match, 'loss'), /already over/);

  const miloWins = recordRound(
    recordRound({ playerWins: 0, miloWins: 0, winner: null }, 'loss'),
    'loss'
  );
  assert.equal(miloWins.winner, 'milo');
});

test('number guessing gives higher/lower hints and ends on the correct guess', () => {
  let game = createGame(12);
  game = submitGuess(game, 8);
  assert.equal(game.hint, 'higher');
  game = submitGuess(game, 16);
  assert.equal(game.hint, 'lower');
  game = submitGuess(game, 12);
  assert.equal(game.status, 'won');
  assert.equal(game.hint, 'correct');
});

test('number guessing validates inputs, prevents repeated guesses, and limits attempts', () => {
  assert.throws(() => createGame(MIN_NUMBER - 1), RangeError);
  assert.throws(() => createGame(MAX_NUMBER + 1), RangeError);
  assert.throws(() => submitGuess(createGame(5), 1.5), RangeError);

  let game = createGame(MAX_NUMBER);
  for (let guess = MIN_NUMBER; guess < MIN_NUMBER + MAX_ATTEMPTS; guess += 1) {
    game = submitGuess(game, guess);
  }

  assert.equal(game.status, 'lost');
  assert.equal(game.hint, 'out-of-attempts');
  assert.throws(() => submitGuess(game, MAX_NUMBER), /already over/);
  const inProgressGame = submitGuess(createGame(10), 4);
  assert.throws(() => submitGuess(inProgressGame, 4), /already guessed/);
});

test('trivia questions have valid multiple-choice answers and can be selected predictably', () => {
  assert.ok(QUESTIONS.length > 0);
  for (const question of QUESTIONS) {
    assert.ok(question.choices.length >= 2);
    assert.ok(question.answer >= 0 && question.answer < question.choices.length);
    assert.equal(isCorrectAnswer(question, question.answer), true);
    assert.equal(isCorrectAnswer(question, (question.answer + 1) % question.choices.length), false);
  }

  assert.equal(getRandomQuestion(() => 0), QUESTIONS[0]);
  assert.equal(getRandomQuestion(() => 0.999999), QUESTIONS[QUESTIONS.length - 1]);
});
