const { EmbedBuilder, SlashCommandBuilder } = require('discord.js');
const {
  DAILY_REWARD_POINTS,
  claimDailyReward
} = require('../services/progressionService');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('daily')
    .setDescription('Claim your once-a-day arcade points.'),

  async execute(interaction) {
    const reward = claimDailyReward(interaction.client.database, {
      userId: interaction.user.id,
      username: interaction.user.username
    });

    const description = reward.claimed
      ? `Here are your **${DAILY_REWARD_POINTS} daily points**! Come back tomorrow for more. ✨`
      : `You’ve already claimed today’s reward. Your points are safe—come back tomorrow!`;

    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle(reward.claimed ? '🎁 Daily reward claimed!' : '🌟 Daily reward')
      .setDescription(`${description}\n\nYour total: **${reward.totalPoints} points**`)
      .setFooter({ text: 'Daily rewards reset at 00:00 UTC.' });

    await interaction.reply({ embeds: [embed] });
  }
};
