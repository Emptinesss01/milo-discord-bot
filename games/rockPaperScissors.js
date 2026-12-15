const MOVES = ['rock', 'paper', 'scissors'];

function resolveRound(playerMove, miloMove) {
  if (!MOVES.includes(playerMove) || !MOVES.includes(miloMove)) {
    throw new RangeError('Moves must be rock, paper, or scissors.');
  }

  if (playerMove === miloMove) {
    return 'tie';
  }

  const playerWins = (
    (playerMove === 'rock' && miloMove === 'scissors')
    || (playerMove === 'paper' && miloMove === 'rock')
    || (playerMove === 'scissors' && miloMove === 'paper')
  );

  return playerWins ? 'win' : 'loss';
}

function recordRound(match, result) {
  if (!['win', 'loss', 'tie'].includes(result)) {
    throw new RangeError('Result must be win, loss, or tie.');
  }

  if (match.winner) {
    throw new Error('This match is already over.');
  }

  const nextMatch = {
    playerWins: match.playerWins + (result === 'win' ? 1 : 0),
    miloWins: match.miloWins + (result === 'loss' ? 1 : 0),
    winner: null
  };

  if (nextMatch.playerWins === 2) {
    nextMatch.winner = 'player';
  } else if (nextMatch.miloWins === 2) {
    nextMatch.winner = 'milo';
  }

  return nextMatch;
}

module.exports = { MOVES, recordRound, resolveRound };
