const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require("discord.js");
const Warn = require('../../../models/moderation/Warn');
const emojis = require("../../../data/emojis");
const { hasCommandAccess, getEffectiveHighestPosition } = require('../../../utils/features/roleAccess');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
function generateWarnId() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}
module.exports = {
  data: new SlashCommandBuilder()
    .setName("warn")
    .setDescription("Warn a user")
    .addUserOption((option) =>
      option.setName("user").setDescription("User to warn").setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName("reason")
        .setDescription("Reason for the warning")
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    await interaction.deferReply();
    if (!hasCommandAccess(interaction.member, "warn")) {
      return interaction.editReply(
        `${emojis.error} ${t("moderation.who_no_perm", lang)}`
      );
    }
    const targetUser = interaction.options.getUser("user");
    const reason =
      interaction.options.getString("reason") || t("moderation.warn_no_reason", lang);
    if (targetUser.bot) {
      return interaction.editReply(
        `${emojis.error} ${t("moderation.warn_bot", lang)}`
      );
    }
    if (targetUser.id === interaction.user.id) {
      return interaction.editReply(
        `${emojis.error} ${t("moderation.warn_self", lang)}`
      );
    }
    const targetMember = await interaction.guild.members
      .fetch(targetUser.id)
      .catch(() => null);
    if (targetMember) {
      if (
        getEffectiveHighestPosition(targetMember) >=
        getEffectiveHighestPosition(interaction.member) &&
        interaction.user.id !== interaction.guild.ownerId
      ) {
        return interaction.editReply(
          `${emojis.error || `${emojis.error}`
          } You cannot warn a user with an equal or higher role.`
        );
      }
    }
    try {
      const warnId = generateWarnId();
      const newWarn = new Warn({
        warnId,
        guildId: interaction.guild.id,
        userId: targetUser.id,
        moderatorId: interaction.user.id,
        reason,
        date: new Date(),
      });
      await newWarn.save();
      await interaction.editReply(
        `${emojis.success} Warned <@${targetUser.id
        }> for: **${reason}** (ID: \`${warnId}\`)`
      );
      try {
        const dmEmbed = new EmbedBuilder()
          .setColor("Red")
          .setTitle(`${emojis.warning} You have been warned`)
          .addFields(
            { name: "Server", value: interaction.guild.name, inline: true },
            { name: "Moderator", value: interaction.user.tag, inline: true },
            { name: "Reason", value: reason }
          )
          .setFooter({ text: `Warn ID: ${warnId}` })
          .setTimestamp();
        await targetUser.send({ embeds: [dmEmbed] }).catch(() => { });
      } catch (err) {
      }
    } catch (error) {
      console.error("Error creating warning:", error);
      await interaction.editReply(
        `${emojis.error} An error occurred while adding the warning.`
      );
    }
  },
};
