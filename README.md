# Milo

Your little arcade buddy.

Milo is a friendly Discord arcade bot: your little arcade buddy. Milo connects to Discord, hosts three mini-games, tracks player progress, and maintains a leaderboard for each server.

## Requirements

- Node.js 22.13.0 or newer
- A Discord application and bot created in the [Discord Developer Portal](https://discord.com/developers/applications)

## Install and configure

1. Install the dependencies:

   ```powershell
   npm.cmd install
   ```

2. Copy `.env.example` to `.env` and fill in:
   - `DISCORD_TOKEN`: the secret token from the Developer Portal's **Bot** page. Never share or commit it.
   - `DISCORD_CLIENT_ID`: the application ID from **General Information**.
   - `DISCORD_GUILD_ID`: your test server ID. Set this for fast, server-specific command registration; leave it blank to register commands globally.
   - `DATABASE_PATH`: optional SQLite file path; defaults to `data/milo.sqlite`.

   Keep `.env` private; it is excluded from Git. If a token is ever exposed, reset it from the Developer Portal before continuing.

3. In the Discord Developer Portal, enable **Guild Install** for the application. Under **Installation**, include the `bot` and `applications.commands` scopes for Guild Install. A redirect URI is not needed to invite a bot. Use the generated install link to add Milo to your test server. Milo currently needs no special bot permissions.

4. Register the slash commands:

   ```powershell
   npm.cmd run register-commands
   ```

   When `DISCORD_GUILD_ID` is set, registration is server-specific and appears quickly. Without it, Milo registers commands globally, which can take time to appear.

5. Start Milo:

   ```powershell
   npm.cmd start
   ```

   In your server, run `/ping` to check that Milo is ready, `/play` to choose a mini-game, `/profile` to see player stats, `/daily` to claim the daily reward, or `/leaderboard` to view server rankings. SQLite creates the database and its tables on startup.

## Commands

- `/ping` — check that Milo is online.
- `/play` — play Rock Paper Scissors, Number Guessing, or Trivia. Each player can have one active game; a 10-second cooldown follows each game.
- `/profile [user]` — view your or another player's global stats.
- `/daily` — claim 25 points once per UTC day. If claimed in a server, points also count toward that server's leaderboard. Daily claims are global, not one per server.
- `/leaderboard` — show the top 10 players by points earned in the current server.

Completed games award 5 points, plus a 10-point bonus for a win. Game sessions expire after five minutes. Game controls are limited to the player who started that game. The games run as solo sessions in a shared server channel; they are not player-versus-player matches.

## Test

Run the unit tests:

```powershell
npm.cmd test
```

## Troubleshooting

- **`401 Unauthorized` during command registration or startup:** check that `DISCORD_TOKEN` is the current bot token. Reset it if it was exposed.
- **`403 Missing Access` or `404 Unknown Guild`:** verify `DISCORD_CLIENT_ID`, `DISCORD_GUILD_ID`, and that this application's bot has been installed in that server with Guild Install enabled.
- **Commands do not appear:** make sure `npm.cmd run register-commands` completed successfully. Guild commands appear quickly; global commands can take longer.
- **`/leaderboard` is empty:** scores are server-specific. Play a game in that server; points earned elsewhere do not carry into its board.

## Data and deployment notes

SQLite stores Discord user IDs, usernames, game statistics, match history, reward claims, server settings, and points in the configured database file. Keep the database private and include it in your backup plan. Stop Milo before copying the database so SQLite's write-ahead log is safely closed.

Run a single Milo process against a local SQLite database. Active game sessions and cooldowns are held in memory, so they do not synchronize across multiple processes or survive a restart. Milo handles `SIGINT` and `SIGTERM` by closing the Discord client and database.

## Project structure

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
- `test/` checks SQLite, mini-game rules, progression, server leaderboard behavior, and game cooldowns.
- `.env.example` documents required configuration; `.gitignore` keeps secrets, dependencies, and local database files out of Git.

Rock Paper Scissors is a best-of-three match, Number Guessing uses six attempts to find a number from 1 to 20, and Trivia presents one randomly selected multiple-choice question per round. SQLite uses Node's built-in `node:sqlite` module, so it does not need a separately compiled native dependency.
