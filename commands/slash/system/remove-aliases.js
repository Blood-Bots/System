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
    .setName("remove-aliases")
    .setDescription("Remove shortcuts from a command | حذف اختصارات للأمر")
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
          "Shortcuts separated by space | الاختصارات المراد حذفها مفصولة بمسافة"
        )
        .setRequired(true)
    ),
  async autocomplete(interaction) {
    try {
      const focusedValue = interaction.options.getFocused();
      const aliasesDocs = await Alias.find({ guildId: interaction.guild.id });
      const commandsWithAliases = aliasesDocs.map((doc) => doc.commandName);
      const filtered = commandsWithAliases.filter((choice) =>
        choice.startsWith(focusedValue.toLowerCase())
      );
      await interaction.respond(
        filtered.slice(0, 25).map((choice) => ({ name: choice, value: choice }))
      );
    } catch (error) {
      console.error("Error in remove-aliases autocomplete:", error);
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
      const targetAliases = shortcutsInput
        .split(/\s+/)
        .filter((a) => a.length > 0);
      if (targetAliases.length === 0) {
        return interaction.reply({
          content: `${emojis.error} ${t("system.rem_alias_usage", getBotLang(configProvider), { prefix: "/" })}`,
          ephemeral: true,
        });
      }
      const result = await Alias.findOneAndUpdate(
        { guildId: interaction.guild.id, commandName },
        { $pull: { aliases: { $in: targetAliases } } },
        { returnDocument: 'after' }
      );
      if (!result) {
        return interaction.reply({
          content: `${emojis.error} ${t("system.rem_alias_not_found", getBotLang(configProvider), { cmd: commandName })}`,
          ephemeral: true,
        });
      }
      if (result.aliases.length === 0) {
        await Alias.deleteOne({ _id: result._id });
      }
      await loadAliases();
      let replyMsg = `${emojis.success} ${t("system.rem_alias_updated", lang, { cmd: commandName })}`;
      replyMsg += `\n${t("system.rem_alias_remaining", lang)} ${
        result.aliases.length > 0 ? result.aliases.join(", ") : t("system.rem_alias_none", lang)
      }`;
      await interaction.reply({
        content: replyMsg,
      });
    } catch (error) {
      console.error("Error in remove-aliases slash command:", error);
      await interaction.reply({
        content: `${emojis.error} ${t("system.rem_alias_error", lang)}`,
        ephemeral: true,
      });
    }
  },
};
