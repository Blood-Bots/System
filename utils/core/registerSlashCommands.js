const { REST, Routes } = require("discord.js");
const fs = require("fs");
const path = require("path");

async function registerSlashCommands(client) {
  try {
    const commands = [];
    const slashDir = path.join(__dirname, "..", "..", "commands", "slash");
    const unifiedDir = path.join(__dirname, "..", "..", "commands");

    function getFiles(dir) {
      const files = [];
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          files.push(...getFiles(fullPath));
        } else if (entry.isFile() && entry.name.endsWith(".js")) {
          files.push(fullPath);
        }
      }
      return files;
    }

    const commandFiles = getFiles(slashDir);

    const unifiedCommandEntries = fs.readdirSync(unifiedDir, { withFileTypes: true });
    for (const entry of unifiedCommandEntries) {
      if (entry.isDirectory() && entry.name !== "slash" && entry.name !== "prefix" && entry.name !== "tickets") {
        const dirPath = path.join(unifiedDir, entry.name);
        commandFiles.push(...getFiles(dirPath));
      }
    }

    client.slashCommands = new Map();

    for (const filePath of commandFiles) {
      try {
        const command = require(filePath);
        if (command.data) {
          commands.push(command.data.toJSON());
          client.slashCommands.set(command.data.name, command);
        } else if (command.slashExecute && command.name) {
          console.warn(`[SLASH] Command ${command.name} has slashExecute but no data property`);
        }
      } catch (err) {
        console.error(`[SLASH] Error loading ${filePath}:`, err);
      }
    }

    const logger = require("./logger");

    if (commands.length === 0) {
      logger.info("SLASH COMMANDS", "No commands found to register");
    }

    const rest = new REST().setToken(process.env.DISCORD_TOKEN);

    logger.info(
      "SLASH COMMANDS",
      `Started refreshing ${commands.length} application (/) commands...`
    );

    const data = await rest.put(Routes.applicationCommands(client.user.id), {
      body: commands,
    });

    logger.success(
      "SLASH COMMANDS",
      `Successfully reloaded ${data.length} application (/) commands.`
    );
  } catch (error) {
    const logger = require("./logger");
    logger.error("SLASH COMMANDS", "Error refreshing commands", error);
  }
}

module.exports = { registerSlashCommands };
