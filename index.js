const fs = require('node:fs');
const path = require('node:path');
const { Client, Collection, GatewayIntentBits } = require('discord.js');
const { config } = require('./config/config');
const { createDatabase } = require('./database/database');
const { loadCommands } = require('./utils/loadCommands');

const database = createDatabase(config.databasePath);
const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.database = database;
client.commands = new Collection();

for (const command of loadCommands()) {
  client.commands.set(command.data.name, command);
}

const eventsPath = path.join(__dirname, 'events');

for (const fileName of fs.readdirSync(eventsPath).filter((name) => name.endsWith('.js'))) {
  const event = require(path.join(eventsPath, fileName));
  const register = event.once ? client.once.bind(client) : client.on.bind(client);

  register(event.name, (...args) => event.execute(...args));
}

client.login(config.token).catch((error) => {
  console.error('Unable to connect Milo to Discord:', error);
  database.close();
  process.exitCode = 1;
});
