const { SlashCommandBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ping')
    .setDescription('Check that Milo is online and ready.'),

  async execute(interaction) {
    interaction.client.database.prepare('SELECT 1').get();
    await interaction.reply('🏓 Pong! Milo is ready to play.');
  }
};
