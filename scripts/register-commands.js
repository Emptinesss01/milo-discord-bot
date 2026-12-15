const { REST, Routes } = require('discord.js');
const { config } = require('../config/config');
const { loadCommands } = require('../utils/loadCommands');

async function registerCommands() {
  const commands = loadCommands().map((command) => command.data.toJSON());
  const rest = new REST({ version: '10' }).setToken(config.token);
  const route = config.guildId
    ? Routes.applicationGuildCommands(config.clientId, config.guildId)
    : Routes.applicationCommands(config.clientId);

  await rest.put(route, { body: commands });
  console.log(`Registered ${commands.length} slash command(s).`);
}

registerCommands().catch((error) => {
  console.error('Unable to register slash commands:', error);
  process.exitCode = 1;
});
