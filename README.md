# Milo

Your little arcade buddy.

Milo is a friendly Discord arcade bot. This project is being built in stages. **Stage 1** provides the Discord connection, slash-command registration, a `/ping` setup check, and a persistent SQLite connection.

## Requirements

- Node.js 22.12.0 or newer
- A Discord application and bot created in the [Discord Developer Portal](https://discord.com/developers/applications)

## Setup

1. Install the dependencies:

   ```powershell
   npm.cmd install
   ```

2. Copy `.env.example` to `.env` and fill in:
   - `DISCORD_TOKEN`: the bot token from the Developer Portal's **Bot** page
   - `DISCORD_CLIENT_ID`: the application ID from **General Information**
   - `DISCORD_GUILD_ID`: (recommended for development) the ID of your test server

   Keep `.env` private; it is excluded from Git.

3. Invite the bot to your test server through **OAuth2 URL Generator**. Select the `bot` and `applications.commands` scopes. Milo currently needs no special bot permissions.

4. Register the slash command:

   ```powershell
   npm.cmd run register-commands
   ```

   When `DISCORD_GUILD_ID` is set, registration is server-specific and appears quickly. Without it, Milo registers the command globally, which can take time to appear.

5. Start Milo:

   ```powershell
   npm.cmd start
   ```

   In your server, run `/ping`. Milo should reply that the arcade is ready. SQLite creates `data/milo.sqlite` on startup; set `DATABASE_PATH` in `.env` to use a different location.

## Test

Run the Stage 1 automated checks:

```powershell
npm.cmd test
```

## Stage 1 files

- `index.js` starts the Discord client, opens SQLite, and loads commands and events.
- `config/config.js` loads and validates the environment configuration.
- `commands/ping.js` provides a small command to confirm Milo and SQLite are responding.
- `events/` contains the startup and slash-command interaction handlers.
- `utils/loadCommands.js` discovers command modules for runtime and registration.
- `scripts/register-commands.js` publishes the slash commands to Discord.
- `database/database.js` opens SQLite and records the initial schema version.
- `test/database.test.js` checks that the SQLite database initializes and can run a query.
- `.env.example` documents required configuration; `.gitignore` keeps secrets, dependencies, and local database files out of Git.

SQLite uses Node's built-in `node:sqlite` module, so it does not need a separately compiled native dependency. Games, profiles, rewards, leaderboards, and the rest of Milo's commands are intentionally left for later stages.
