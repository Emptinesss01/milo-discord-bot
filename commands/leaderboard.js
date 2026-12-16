const { EmbedBuilder, MessageFlags, SlashCommandBuilder } = require('discord.js');
const {
  DEFAULT_LEADERBOARD_LIMIT,
  getServerLeaderboard
} = require('../services/progressionService');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('leaderboard')
    .setDescription('See the top arcade players in this server.'),

  async execute(interaction) {
    if (!interaction.guildId) {
      await interaction.reply({
        content: 'Leaderboards are server-specific. Run `/leaderboard` in a server to see its rankings.',
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const players = getServerLeaderboard(
      interaction.client.database,
      interaction.guildId,
      DEFAULT_LEADERBOARD_LIMIT
    );

    const description = players.length
      ? players.map((player, index) => {
        const medal = ['🥇', '🥈', '🥉'][index] || `**${index + 1}.**`;
        return `${medal} **${player.username}** — ${player.points} points`;
      }).join('\n')
      : 'No scores yet—play a game here to be the first on the board!';

    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle(`🏆 ${interaction.guild.name} Leaderboard`)
      .setDescription(description)
      .setFooter({ text: 'Rankings include points earned in this server.' });

    await interaction.reply({ embeds: [embed] });
  }
};
