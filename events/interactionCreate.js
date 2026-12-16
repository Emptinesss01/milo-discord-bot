const { Events, MessageFlags } = require('discord.js');

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    if (!interaction.isChatInputCommand()) {
      return;
    }

    const command = interaction.client.commands.get(interaction.commandName);

    if (!command) {
      try {
        await interaction.reply({
          content: "I don't know that command yet. Try again after Milo is updated!",
          flags: MessageFlags.Ephemeral
        });
      } catch (error) {
        console.error('Unable to acknowledge an unknown slash command:', error);
      }
      return;
    }

    try {
      await command.execute(interaction);
    } catch (error) {
      console.error(`Command /${interaction.commandName} failed:`, error);

      const response = {
        content: 'Oops! Milo hit a small snag. Please try again in a moment.',
        flags: MessageFlags.Ephemeral
      };

      try {
        if (interaction.replied || interaction.deferred) {
          await interaction.followUp(response);
        } else {
          await interaction.reply(response);
        }
      } catch (replyError) {
        console.error(`Unable to send the error response for /${interaction.commandName}:`, replyError);
      }
    }
  }
};
