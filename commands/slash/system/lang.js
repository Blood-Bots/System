const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require("discord.js");
const configProvider = require("../../../systems/core/configProvider");
const emojis = require("../../../data/emojis");
const { t, getBotLang } = require("../../../utils/core/i18n");

function isAuthorized(interaction) {
  if (!interaction.guild || !interaction.member) return false;
  if (interaction.guild.ownerId === interaction.user.id) return true;
  if (interaction.member.permissions?.has(PermissionFlagsBits.Administrator)) return true;

  const owners = configProvider.getArray("OWNER_ID") || [];
  const envOwners = (process.env.OWNER_ID || "").split(",").map(s => s.trim()).filter(Boolean);
  return owners.includes(interaction.user.id) || envOwners.includes(interaction.user.id);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("lang")
    .setDescription("تغيير لغة البوت في السيرفر / Change server bot language")
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption(option =>
      option
        .setName("language")
        .setDescription("اختر اللغة / Choose language")
        .setRequired(true)
        .addChoices(
          { name: "العربية (Arabic)", value: "ar" },
          { name: "English (الإنجليزية)", value: "en" }
        )
    ),
  async slashExecute(interaction) {
    const currentLang = getBotLang(configProvider);
    if (!isAuthorized(interaction)) {
      return interaction.reply({
        content: `${emojis.error} ${t("ui_utils.lang_no_perm", currentLang)}`,
        flags: MessageFlags.Ephemeral
      });
    }

    const targetLang = interaction.options.getString("language");
    try {
      await configProvider.set("BOT_LANG", targetLang);
      const langName = targetLang === "en" ? "English" : "العربية";
      return interaction.reply({
        content: `${emojis.success} ${t("ui_utils.lang_updated", targetLang, { langName, langCode: targetLang })}`,
        flags: MessageFlags.Ephemeral
      });
    } catch (error) {
      console.error("Error in lang slash command:", error);
      return interaction.reply({
        content: `${emojis.error} ${t("ui_utils.lang_err", currentLang)}`,
        flags: MessageFlags.Ephemeral
      });
    }
  }
};

