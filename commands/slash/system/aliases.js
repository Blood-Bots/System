const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const fs = require("fs");
const path = require("path");
const emojis = require("../../../data/emojis");
const Alias = require('../../../models/users/Alias');
const { loadAliases } = require("../../../handlers/commandHandler");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  data: new SlashCommandBuilder()
    .setName("aliases")
    .setDescription("Create shortcuts for a command | إنشاء اختصارات للأمر")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption((option) =>
      option
        .setName("command")
        .setDescription("The command name | اسم الأمر")
        .setRequired(true)
        .setAutocomplete(true)
    )
    .addStringOption((option) =>
      option
        .setName("shortcuts")
        .setDescription(
          "Shortcuts separated by space | الاختصارات مفصولة بمسافة"
        )
        .setRequired(true)
    ),
  async autocomplete(interaction) {
    try {
      const focusedValue = interaction.options.getFocused();
      const prefixDir = path.join(__dirname, "../../prefix");
      let files = [];
      function scanDir(dir) {
        if (!fs.existsSync(dir)) return;
        const items = fs.readdirSync(dir);
        for (const item of items) {
          const fullPath = path.join(dir, item);
          const stat = fs.statSync(fullPath);
          if (stat.isDirectory()) {
            scanDir(fullPath);
          } else if (item.endsWith(".js")) {
            files.push(item.replace(".js", ""));
          }
        }
      }
      scanDir(prefixDir);
      const filtered = files.filter((choice) =>
        choice.startsWith(focusedValue.toLowerCase())
      );
      await interaction.respond(
        filtered.slice(0, 25).map((choice) => ({ name: choice, value: choice }))
      );
    } catch (error) {
      console.error("Error in alias autocomplete:", error);
    }
  },
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    try {
      const commandName = interaction.options
        .getString("command")
        .toLowerCase();
      const shortcutsInput = interaction.options
        .getString("shortcuts")
        .toLowerCase();
      const newAliases = shortcutsInput
        .split(/\s+/)
        .filter((a) => a.length > 0);
      if (newAliases.length === 0) {
        return interaction.reply({
          content: `${emojis.error} ${t("system.alias_usage", getBotLang(configProvider), { prefix: "/" })}`,
          ephemeral: true,
        });
      }
      const prefixDir = path.join(__dirname, "../../prefix");
      let fileExists = false;
      function findCommandFile(dir, cmdName) {
        if (!fs.existsSync(dir)) return false;
        const items = fs.readdirSync(dir);
        for (const item of items) {
          const itemPath = path.join(dir, item);
          const stat = fs.statSync(itemPath);
          if (stat.isDirectory()) {
            if (findCommandFile(itemPath, cmdName)) return true;
          } else if (item.toLowerCase() === `${cmdName}.js`.toLowerCase()) {
            return true;
          }
        }
        return false;
      }
      if (findCommandFile(prefixDir, commandName)) {
        fileExists = true;
      }
      const existingDoc = await Alias.findOne({ guildId: interaction.guild.id, commandName });
      if (existingDoc) {
        fileExists = true;
      }
      if (!fileExists) {
        return interaction.reply({
          content: `${emojis.error} ${t("system.alias_cmd_not_found", lang, { cmd: commandName })}`,
          ephemeral: true,
        });
      }
      const result = await Alias.findOneAndUpdate(
        { guildId: interaction.guild.id, commandName },
        { $addToSet: { aliases: { $each: newAliases } } },
        { upsert: true, returnDocument: 'after' }
      );
      await loadAliases();
      let replyMsg = `${emojis.success} ${t("system.alias_updated", lang, { cmd: commandName })}`;
      replyMsg += `\n${t("system.alias_list", lang, { aliases: result.aliases.join(", ") })}`;
      await interaction.reply({
        content: replyMsg,
      });
    } catch (error) {
      console.error("Error in aliases slash command:", error);
      await interaction.reply({
        content: `${emojis.error} ${t("system.alias_error", lang)}`,
        ephemeral: true,
      });
    }
  },
};
