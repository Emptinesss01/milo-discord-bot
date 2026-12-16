# Milo

Your little arcade buddy.

Milo is a friendly Discord arcade bot. This project is being built in stages. **Stage 1** provides the Discord connection, slash-command registration, a `/ping` setup check, and a persistent SQLite connection. **Stage 2** adds three playable mini-games through `/play`. **Stage 3** tracks player profiles, points, match history, and daily rewards in SQLite. **Stage 4** adds server-specific leaderboards and settings.

## Requirements

- Node.js 22.13.0 or newer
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

   In your server, run `/ping` to check that Milo is ready, `/play` to choose a mini-game, `/profile` to see player stats, `/daily` to claim the daily reward, or `/leaderboard` to view server rankings. SQLite creates `data/milo.sqlite` on startup; set `DATABASE_PATH` in `.env` to use a different location.

## Test

Run the automated checks:

```powershell
npm.cmd test
```

## Stage 1–4 files

- `index.js` starts the Discord client, opens SQLite, and loads commands and events.
- `config/config.js` loads and validates the environment configuration.
- `commands/ping.js` provides a small command to confirm Milo and SQLite are responding.
- `commands/play.js` presents the game picker and runs each game using buttons or a select menu.
- `commands/profile.js` shows a player’s games played, wins, losses, points, and favorite game.
- `commands/daily.js` awards a daily reward once per player per UTC day.
- `commands/leaderboard.js` shows the top 10 players by points earned in the current server.
- `games/rockPaperScissors.js`, `games/numberGuessing.js`, and `games/trivia.js` contain testable game rules and question data.
- `services/progressionService.js` stores completed games, calculates global and server points, updates profiles, and prevents duplicate daily claims.
- `events/` contains the startup and slash-command interaction handlers.
- `utils/loadCommands.js` discovers command modules for runtime and registration.
- `scripts/register-commands.js` publishes the slash commands to Discord.
- `database/database.js` opens SQLite and initializes versioned player, game-statistics, match-history, daily-reward, and server-settings tables.
- `test/` checks SQLite, mini-game rules, progression, and server leaderboard behavior.
- `.env.example` documents required configuration; `.gitignore` keeps secrets, dependencies, and local database files out of Git.

Rock Paper Scissors is a best-of-three match, Number Guessing uses six attempts to find a number from 1 to 20, and Trivia presents one randomly selected multiple-choice question per round. Completed games award 5 points, with a 10-point bonus for a win. `/daily` awards 25 points once per UTC day by default; a server setting can customize that amount. Profiles show a player’s global totals, while `/leaderboard` ranks points earned in the current server from games and daily rewards claimed there. Daily rewards can only be claimed once per player globally per UTC day. Game messages are visible in the channel, but only the person who started a game can control it. Sessions expire after five minutes. SQLite uses Node's built-in `node:sqlite` module, so it does not need a separately compiled native dependency.
