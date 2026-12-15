const path = require('node:path');
const dotenv = require('dotenv');

dotenv.config();

function requiredEnvironmentValue(name) {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Missing ${name}. Add it to your .env file.`);
  }

  return value;
}

const config = {
  token: requiredEnvironmentValue('DISCORD_TOKEN'),
  clientId: requiredEnvironmentValue('DISCORD_CLIENT_ID'),
  guildId: process.env.DISCORD_GUILD_ID || null,
  databasePath: path.resolve(process.cwd(), process.env.DATABASE_PATH || 'data/milo.sqlite')
};

module.exports = { config };
