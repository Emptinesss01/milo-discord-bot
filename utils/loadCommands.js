const fs = require('node:fs');
const path = require('node:path');

function loadCommands() {
  const commandsPath = path.join(__dirname, '..', 'commands');

  return fs.readdirSync(commandsPath)
    .filter((fileName) => fileName.endsWith('.js'))
    .map((fileName) => require(path.join(commandsPath, fileName)));
}

module.exports = { loadCommands };
