const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const AutoReply = require('../../../models/automation/AutoReply');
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
    const deleted = await AutoReply.findOneAndDelete({
      guildId: interaction.guild.id,
      trigger: trigger,
    });
    if (deleted) {
      await interaction.reply({
        content: `${emojis.success} ${t("system.del_ar_success", lang, { trigger })}`,
        ephemeral: true,
      });
    } else {
      await interaction.reply({
        content: `${emojis.error} ${t("system.del_ar_not_found", lang)}`,
        ephemeral: true,
      });
    }
  } catch (error) {
    console.error("Error in deleteautoreply command:", error);
    await interaction.reply({
      content: `${emojis.error} ${t("admin.cmd_error", lang)}`,
      ephemeral: true,
    });
  }
}
const data = new SlashCommandBuilder()
  .setName("deleteautoreply")
  .setDescription("حذف رد تلقائي من النظام")
  .addStringOption((option) =>
    option
      .setName("trigger")
      .setDescription("الكلمة المراد حذفها")
      .setRequired(true)
  );
module.exports = { slashExecute, data };
