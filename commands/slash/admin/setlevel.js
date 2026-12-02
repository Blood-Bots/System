const { PermissionFlagsBits, SlashCommandBuilder } = require("discord.js");
const UserStats = require('../../../models/users/UserStats');
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require("../../../utils/features/roleAccess");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
async function slashExecute(interaction) {
  const lang = getBotLang(configProvider);
  try {
    if (!interaction.guild) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.guild_only", lang)}`,
        ephemeral: true,
      });
    }
    if (!hasCommandAccess(interaction.member, "setlevel")) {
      return interaction.reply({
        content: `${emojis.error} ${t("moderation.who_no_perm", lang)}`,
        ephemeral: true,
      });
    }
    const targetUser = interaction.options.getUser("user");
    const type = interaction.options.getString("type");
    const level = interaction.options.getInteger("level") ?? 0;
    const userId = targetUser.id;
    const guildId = interaction.guild.id;
    if (type === "resetall") {
      await UserStats.findOneAndUpdate(
        { userId, guildId },
        {
          $set: {
            "messages.total": 0,
            "voice.total": 0
          }
        },
        { upsert: true }
      );
      return interaction.reply({
        content: `${emojis.success} ${t("admin.setlevel_reset_done", lang, { userId })}`,
        ephemeral: true,
      });
    }
    if (level < 0) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.setlevel_invalid_num", lang)}`,
        ephemeral: true,
      });
    }
    if (type === "chat") {
      await UserStats.findOneAndUpdate(
        { userId, guildId },
        { $set: { "messages.total": level * 300 } },
        { upsert: true }
      );
      return interaction.reply({
        content: `${emojis.success} ${t("admin.setlevel_chat_done", lang, { userId, level, total: level * 300 })}`,
        ephemeral: true,
      });
    } else {
      await UserStats.findOneAndUpdate(
        { userId, guildId },
        { $set: { "voice.total": level * 5400000 } },
        { upsert: true }
      );
      const hoursText = (level * 1.5).toFixed(1);
      return interaction.reply({
        content: `${emojis.success} ${t("admin.setlevel_voice_done", lang, { userId, level, hours: hoursText })}`,
        ephemeral: true,
      });
    }
  } catch (error) {
    console.error("Error in setlevel slash command:", error);
    await interaction.reply({
      content: `${emojis.error} ${t("admin.cmd_error", lang)}`,
      ephemeral: true,
    });
  }
}
const data = new SlashCommandBuilder()
  .setName("setlevel")
  .setDescription("تعديل أو تصفير لفل الشات أو الصوت لعضو")
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addUserOption((option) =>
    option
      .setName("user")
      .setDescription("العضو المراد تعديل لفله")
      .setRequired(true)
  )
  .addStringOption((option) =>
    option
      .setName("type")
      .setDescription("النوع (شات، صوت، أو تصفير الكل)")
      .setRequired(true)
      .addChoices(
        { name: "لفل الشات (Chat Level)", value: "chat" },
        { name: "لفل الصوت (Voice Level)", value: "voice" },
        { name: "تصفير الكل (Reset All)", value: "resetall" }
      )
  )
  .addIntegerOption((option) =>
    option
      .setName("level")
      .setDescription("المستوى الجديد المطلوب تعيينه")
      .setRequired(false)
  );
module.exports = { slashExecute, data };
