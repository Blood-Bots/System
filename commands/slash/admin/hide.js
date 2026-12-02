const {
  PermissionFlagsBits,
  ChannelType,
  SlashCommandBuilder,
} = require("discord.js");
const { hasCommandAccess } = require('../../../utils/features/roleAccess');
const emojis = require("../../../data/emojis");
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
async function slashExecute(interaction) {
  const lang = getBotLang(configProvider);
  try {
    if (!interaction.guild) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.guild_only", lang)}`,
        ephemeral: true,
      });
    }
    if (!hasCommandAccess(interaction.member, "hide")) {
      return interaction.reply({
        content: `${emojis.error} ${t("moderation.who_no_perm", lang)}`,
        ephemeral: true,
      });
    }
    const target =
      interaction.options.getChannel("channel") || interaction.channel;
    if (target.type === ChannelType.GuildCategory) {
      const channels = target.children.cache.filter(
        (ch) => ch.type !== ChannelType.GuildCategory
      );
      let hiddenCount = 0;
      for (const channel of channels.values()) {
        try {
          await channel.permissionOverwrites.edit(
            interaction.guild.roles.everyone,
            {
              ViewChannel: false,
            }
          );
          hiddenCount++;
        } catch (error) {
          console.error(`[Hide] Error hiding channel ${channel.id}:`, error);
        }
      }
      await interaction.reply({
        content: `${emojis.success} ${t("admin.hide_category_success", lang, { count: hiddenCount, category: target.name })}`,
        ephemeral: true,
      });
    } else {
      await target.permissionOverwrites.edit(interaction.guild.roles.everyone, {
        ViewChannel: false,
      });
      await interaction.reply({
        content: `${emojis.success} ${t("admin.hide_success", lang, { channel: target })}`,
        ephemeral: true,
      });
    }
  } catch (error) {
    console.error("Error in hide slash command:", error);
    await interaction.reply({
      content: `${emojis.error} ${t("admin.cmd_error", lang)}`,
      ephemeral: true,
    });
  }
}
const data = new SlashCommandBuilder()
  .setName("hide")
  .setDescription("إخفاء قناة أو كاتيجوري")
  .addChannelOption((option) =>
    option
      .setName("channel")
      .setDescription("القناة أو الكاتيجوري (اختياري)")
      .setRequired(false)
  );
module.exports = { slashExecute, data };
