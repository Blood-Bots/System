const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const fs = require("fs");
const path = require("path");
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
async function slashExecute(interaction) {
  const lang = getBotLang(configProvider);
  try {
    if (
      !interaction.member?.permissions.has(PermissionFlagsBits.Administrator)
    ) {
      return interaction.reply({
        content: `${emojis.error} ${t("system.perm_admin_only", lang)}`,
        ephemeral: true,
      });
    }
    const trigger = interaction.options.getString("trigger").trim();
    const response = interaction.options.getString("response").trim().replace(/\\n/g, "\n");
    const AutoReply = require('../../../models/automation/AutoReply');
    await AutoReply.findOneAndUpdate(
      { guildId: interaction.guild.id, trigger: trigger },
      {
        response: response,
        createdBy: interaction.user.id,
        allowedRoles: [],
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );
    await interaction.reply({
      content: `${emojis.success} ${t("system.ar_saved", lang, { trigger, response: response.slice(0, 100) + (response.length > 100 ? "..." : "") })}`,
      ephemeral: true,
    });
  } catch (error) {
    console.error("Error in autoreply slash command:", error);
    await interaction.reply({
      content: `${emojis.error} ${t("admin.cmd_error", lang)}`,
      ephemeral: true,
    });
  }
}
const data = new SlashCommandBuilder()
  .setName("autoreply")
  .setDescription("إضافة رد تلقائي جديد للنظام")
  .addStringOption((option) =>
    option
      .setName("trigger")
      .setDescription("الكلمة التي سيستجيب لها البوت")
      .setRequired(true)
  )
  .addStringOption((option) =>
    option
      .setName("response")
      .setDescription("الرد الذي سيرسله البوت (استخدم \\n للسطر الجديد)")
      .setRequired(true)
  );
module.exports = { slashExecute, data };
