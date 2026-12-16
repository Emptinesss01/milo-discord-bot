const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags,
  SlashCommandBuilder,
  StringSelectMenuBuilder
} = require('discord.js');
const {
  MAX_ATTEMPTS,
  MAX_NUMBER,
  MIN_NUMBER,
  createGame: createGuessingGame,
  submitGuess
} = require('../games/numberGuessing');
const { MOVES, recordRound, resolveRound } = require('../games/rockPaperScissors');
const { getRandomQuestion, isCorrectAnswer } = require('../games/trivia');
const { recordGameResult } = require('../services/progressionService');
const { createGameSessionLimiter } = require('../utils/gameSessionLimiter');

const COLOR = 0x5865f2;
const COLLECTION_TIME = 5 * 60 * 1000;
const COOLDOWN_TIME = 10_000;
const MOVE_EMOJI = { rock: '🪨', paper: '📄', scissors: '✂️' };
const gameSessionLimiter = createGameSessionLimiter({ cooldownMs: COOLDOWN_TIME });

function makeEmbed(title, description) {
  return new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(title)
    .setDescription(description)
    .setFooter({ text: 'Milo • Your little arcade buddy' });
}

function gamePicker() {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId('milo:game')
      .setPlaceholder('Pick a game to play')
      .addOptions(
        { label: 'Rock Paper Scissors', value: 'rps', description: 'First to two round wins takes the match.' },
        { label: 'Number Guessing', value: 'guess', description: 'Find Milo’s number in six guesses.' },
        { label: 'Trivia Challenge', value: 'trivia', description: 'Answer a multiple-choice question.' }
      )
  );
}

function moveButtons(disabled = false) {
  return new ActionRowBuilder().addComponents(
    ...MOVES.map((move) => new ButtonBuilder()
      .setCustomId(`milo:rps:${move}`)
      .setLabel(`${MOVE_EMOJI[move]} ${move[0].toUpperCase()}${move.slice(1)}`)
      .setStyle(ButtonStyle.Primary)
      .setDisabled(disabled))
  );
}

function guessMenu(game) {
  const options = [];
  for (let number = MIN_NUMBER; number <= MAX_NUMBER; number += 1) {
    if (!game.guesses.includes(number)) {
      options.push({ label: String(number), value: String(number) });
    }
  }

  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId('milo:guess')
      .setPlaceholder('Choose your guess')
      .addOptions(options)
  );
}

function triviaButtons(question, disabled = false) {
  return question.choices.map((choice, index) => new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`milo:trivia:${index}`)
      .setLabel(choice)
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled)
  ));
}

function remainingGuessText(game) {
  return `Guesses left: **${MAX_ATTEMPTS - game.guesses.length}**`;
}

function getRpsMiloMove() {
  return MOVES[Math.floor(Math.random() * MOVES.length)];
}

function saveGameResult(state, game, outcome) {
  return recordGameResult(state.database, {
    userId: state.userId,
    username: state.username,
    serverId: state.serverId,
    game,
    outcome
  });
}

function pointsText(reward) {
  const winBonus = reward.winBonus > 0 ? ' (including a 10-point win bonus)' : '';
  const serverPoints = reward.serverPoints === null
    ? ''
    : ` Server leaderboard: **${reward.serverPoints}**.`;
  return `\n\n✨ You earned **${reward.pointsAwarded} points**${winBonus}. Total: **${reward.totalPoints}**.${serverPoints}`;
}

async function handleGameChoice(component, state) {
  const choice = component.values[0];

  if (choice === 'rps') {
    state.game = { playerWins: 0, miloWins: 0, winner: null };
    state.type = 'rps';
    await component.update({
      embeds: [makeEmbed('🪨 Rock Paper Scissors', 'Best of three! Choose your move.\n\nYou **0** — Milo **0**')],
      components: [moveButtons()]
    });
    return;
  }

  if (choice === 'guess') {
    state.game = createGuessingGame();
    state.type = 'guess';
    await component.update({
      embeds: [makeEmbed(
        '🔢 Number Guessing',
        `I picked a number from **${MIN_NUMBER} to ${MAX_NUMBER}**. Can you find it?\n${remainingGuessText(state.game)}`
      )],
      components: [guessMenu(state.game)]
    });
    return;
  }

  if (choice === 'trivia') {
    state.game = getRandomQuestion();
    state.type = 'trivia';
    await component.update({
      embeds: [makeEmbed(`🧠 Trivia Challenge`, state.game.prompt)],
      components: triviaButtons(state.game)
    });
    return;
  }

  await component.reply({
    content: 'I could not find that game. Please run `/play` again.',
    flags: MessageFlags.Ephemeral
  });
}

async function handleRpsMove(component, state) {
  const playerMove = component.customId.slice('milo:rps:'.length);
  const miloMove = getRpsMiloMove();
  const result = resolveRound(playerMove, miloMove);
  state.game = recordRound(state.game, result);

  const resultText = result === 'tie'
    ? 'It’s a tie—let’s try that round again!'
    : result === 'win'
      ? 'You win this round! 🎉'
      : 'Milo wins this round! 🤖';
  const score = `You **${state.game.playerWins}** — Milo **${state.game.miloWins}**`;

  if (state.game.winner) {
    const outcome = state.game.winner === 'player' ? 'You won the match! 🎉' : 'Milo won the match! 🤖';
    const reward = saveGameResult(state, 'rps', state.game.winner === 'player' ? 'win' : 'loss');
    await component.update({
      embeds: [makeEmbed(
        '🪨 Rock Paper Scissors',
        `You played ${MOVE_EMOJI[playerMove]} **${playerMove}**; I played ${MOVE_EMOJI[miloMove]} **${miloMove}**.\n${resultText}\n\n${score}\n\n**${outcome}**${pointsText(reward)}`
      )],
      components: []
    });
    return true;
  }

  await component.update({
    embeds: [makeEmbed(
      '🪨 Rock Paper Scissors',
      `You played ${MOVE_EMOJI[playerMove]} **${playerMove}**; I played ${MOVE_EMOJI[miloMove]} **${miloMove}**.\n${resultText}\n\n${score}\n\nChoose your next move!`
    )],
    components: [moveButtons()]
  });
  return false;
}

async function handleGuess(component, state) {
  const guess = Number(component.values[0]);
  state.game = submitGuess(state.game, guess);

  if (state.game.status === 'won') {
    const reward = saveGameResult(state, 'guess', 'win');
    await component.update({
      embeds: [makeEmbed(
        '🔢 Number Guessing',
        `You got it! **${guess}** was my number. Great guessing! 🎉${pointsText(reward)}`
      )],
      components: []
    });
    return true;
  }

  if (state.game.status === 'lost') {
    const reward = saveGameResult(state, 'guess', 'loss');
    await component.update({
      embeds: [makeEmbed(
        '🔢 Number Guessing',
        `Out of guesses! My number was **${state.game.target}**. Want another go? Run \`/play\`.${pointsText(reward)}`
      )],
      components: []
    });
    return true;
  }

  const hint = state.game.hint === 'higher' ? 'Try a **higher** number!' : 'Try a **lower** number!';
  await component.update({
    embeds: [makeEmbed(
      '🔢 Number Guessing',
      `Not quite! ${hint}\n${remainingGuessText(state.game)}`
    )],
    components: [guessMenu(state.game)]
  });
  return false;
}

async function handleTriviaAnswer(component, state) {
  const answerIndex = Number(component.customId.slice('milo:trivia:'.length));
  const correct = isCorrectAnswer(state.game, answerIndex);
  const answer = state.game.choices[state.game.answer];
  const reward = saveGameResult(state, 'trivia', correct ? 'win' : 'loss');
  const description = correct
    ? `That’s right! The answer is **${answer}**. Nice one! 🎉${pointsText(reward)}`
    : `Not quite! The answer was **${answer}**. Good try!${pointsText(reward)}`;

  await component.update({
    embeds: [makeEmbed('🧠 Trivia Challenge', `${state.game.prompt}\n\n${description}`)],
    components: triviaButtons(state.game, true)
  });
  return true;
}

async function handleComponent(component, state, ownerId) {
  if (component.user.id !== ownerId) {
    await component.reply({
      content: 'This is someone else’s game. Run `/play` to start your own!',
      flags: MessageFlags.Ephemeral
    });
    return false;
  }

  if (state.finished) {
    await component.reply({
      content: 'That game is already over. Run `/play` to start a new one!',
      flags: MessageFlags.Ephemeral
    });
    return false;
  }

  if (component.customId === 'milo:game') {
    await handleGameChoice(component, state);
    return false;
  }

  if (state.type === 'rps' && component.customId.startsWith('milo:rps:')) {
    return handleRpsMove(component, state);
  }

  if (state.type === 'guess' && component.customId === 'milo:guess') {
    return handleGuess(component, state);
  }

  if (state.type === 'trivia' && component.customId.startsWith('milo:trivia:')) {
    return handleTriviaAnswer(component, state);
  }

  await component.reply({
    content: 'That game is no longer active. Run `/play` to start a new one!',
    flags: MessageFlags.Ephemeral
  });
  return false;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('play')
    .setDescription('Pick a mini-game and play with Milo.'),

  async execute(interaction) {
    const session = gameSessionLimiter.acquire(interaction.user.id);

    if (!session.acquired) {
      const message = session.reason === 'active'
        ? 'You already have a game in progress. Finish it before starting another!'
        : `Take a tiny breather, then try /play again in ${Math.ceil(session.remainingMs / 1000)} seconds.`;

      await interaction.reply({ content: message, flags: MessageFlags.Ephemeral });
      return;
    }

    const state = {
      type: null,
      game: null,
      database: interaction.client.database,
      userId: interaction.user.id,
      username: interaction.user.username,
      serverId: interaction.guildId
    };

    try {
      await interaction.reply({
        embeds: [makeEmbed('🎮 Milo’s Arcade', 'Choose a game and let’s play!')],
        components: [gamePicker()]
      });

      const message = await interaction.fetchReply();
      const collector = message.createMessageComponentCollector({ time: COLLECTION_TIME });
      let handlingInteraction = false;

      collector.on('collect', (component) => {
        if (handlingInteraction) {
          component.reply({
            content: 'One moment while Milo updates the game!',
            flags: MessageFlags.Ephemeral
          }).catch((error) => {
            console.error('Unable to acknowledge overlapping game interaction:', error);
          });
          return;
        }

        handlingInteraction = true;
        handleComponent(component, state, interaction.user.id)
          .then((finished) => {
            if (finished) {
              state.finished = true;
              collector.stop('game-finished');
            }
          })
          .catch(async (error) => {
            console.error('Game interaction failed:', error);
            state.finished = true;
            collector.stop('game-error');

            try {
              await interaction.editReply({
                embeds: [makeEmbed(
                  '⚠️ Game paused',
                  'Milo hit a snag while finishing this game. Check `/profile` before starting another round.'
                )],
                components: []
              });
            } catch (editError) {
              console.error('Unable to update failed game:', editError);
            }

            const response = {
              content: 'Oops! Milo hit a small snag while finishing that game.',
              flags: MessageFlags.Ephemeral
            };

            try {
              if (component.replied || component.deferred) {
                await component.followUp(response);
              } else {
                await component.reply(response);
              }
            } catch (replyError) {
              console.error('Unable to acknowledge failed game interaction:', replyError);
            }
          })
          .finally(() => {
            handlingInteraction = false;
          });
      });

      collector.on('end', (_collected, reason) => {
        session.release();
        if (reason !== 'time') {
          return;
        }

        interaction.editReply({
          embeds: [makeEmbed('⏰ Game paused', 'This game timed out. Run `/play` whenever you’re ready for another!')],
          components: []
        }).catch((error) => {
          console.error('Unable to update timed-out game:', error);
        });
      });
    } catch (error) {
      session.release();
      throw error;
    }
  }
};
