const { EmbedBuilder, SlashCommandBuilder } = require('discord.js');
const { getProfile } = require('../services/progressionService');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('profile')
    .setDescription('View a player’s Milo arcade profile.')
    .addUserOption((option) => option
      .setName('user')
      .setDescription('Whose profile would you like to see?')
      .setRequired(false)),

  async execute(interaction) {
    const user = interaction.options.getUser('user') || interaction.user;
    const profile = getProfile(interaction.client.database, {
      userId: user.id,
      username: user.username
    });

    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle('🕹️ Player Profile')
      .setThumbnail(user.displayAvatarURL())
      .addFields(
        { name: 'Username', value: profile.username, inline: true },
        { name: 'Total points', value: String(profile.total_points), inline: true },
        { name: 'Favorite game', value: profile.favoriteGame, inline: true },
        { name: 'Games played', value: String(profile.games_played), inline: true },
        { name: 'Wins', value: String(profile.wins), inline: true },
        { name: 'Losses', value: String(profile.losses), inline: true }
      )
      .setFooter({ text: 'Milo • Your little arcade buddy' });

    await interaction.reply({ embeds: [embed] });
  }
};
