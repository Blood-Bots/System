const { SlashCommandBuilder } = require("discord.js");
const Prison = require('../../../models/moderation/Prison');
const emojis = require("../../../data/emojis");
const { hasCommandAccess, getEffectiveHighestPosition } = require('../../../utils/features/roleAccess');
const { PRISON_ROLE_ID } = require("../../../config/rolePermissions");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  data: new SlashCommandBuilder()
    .setName("unprison")
    .setDescription("Remove the prison role from a user")
    .addUserOption((option) =>
      option
        .setName("user")
        .setDescription("User to remove from prison")
        .setRequired(true)
    ),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    await interaction.deferReply();
    if (!hasCommandAccess(interaction.member, "unprison")) {
      return interaction.editReply(
        `${emojis.error} ${t("moderation.who_no_perm", lang)}`
      );
    }
    const targetUser = interaction.options.getUser("user");
    const targetMember = await interaction.guild.members
      .fetch(targetUser.id)
      .catch(() => null);
    if (!targetMember) {
      return interaction.editReply(
        `${emojis.error} ${t("moderation.prison_not_in_guild", lang)}`
      );
    }
    if (
      getEffectiveHighestPosition(targetMember) >=
      getEffectiveHighestPosition(interaction.member) &&
      interaction.user.id !== interaction.guild.ownerId
    ) {
      return interaction.editReply(
        `${emojis.error} ${t("moderation.unprison_higher_role", lang)}`
      );
    }
    try {
      const existingPrison = await Prison.findOne({
        guildId: interaction.guild.id,
        userId: targetUser.id,
      });
      if (!existingPrison) {
        return interaction.editReply(
          `${emojis.error} ${t("moderation.unprison_not_in_prison", lang)}`
        );
      }
      const botMember = await interaction.guild.members.fetch(interaction.client.user.id);
      const finalRoles = new Set();

      finalRoles.add(interaction.guild.id);

      for (const [roleId, role] of targetMember.roles.cache) {
        if (role.managed || role.position >= botMember.roles.highest.position) {
          finalRoles.add(roleId);
        }
      }

      if (existingPrison.roles) {
        for (const roleId of existingPrison.roles) {
          const role = interaction.guild.roles.cache.get(roleId);
          if (role) {
            if (!role.managed && role.position < botMember.roles.highest.position) {
              finalRoles.add(roleId);
            }
          }
        }
      }

      for (const pid of PRISON_ROLE_ID) {
        finalRoles.delete(pid);
      }

      await targetMember.roles.set(Array.from(finalRoles)).catch(err => {
        console.error("[UNPRISON] Error setting roles in unprison command:", err);
      });
      await Prison.deleteOne({ _id: existingPrison._id });
      await interaction.editReply(
        `${emojis.success} ${t("moderation.unprison_success", lang, { userId: targetUser.id })}`
      );
      try {
        const { EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder } = require("discord.js");
        const dmEmbed = new EmbedBuilder()
          .setColor("#00FF00")
          .setTitle(`${emojis.success} ${t("moderation.unprison_dm_title", lang)}`)
          .setDescription(t("moderation.unprison_dm_desc", lang, { guild: interaction.guild.name }))
          .addFields(
            { name: `${emojis.user} ${t("moderation.prison_dm_by", lang)}`, value: `${interaction.user.tag}`, inline: true }
          )
          .setThumbnail(interaction.guild.iconURL({ dynamic: true }))
          .setTimestamp()
          .setFooter({ text: interaction.guild.name, iconURL: interaction.guild.iconURL({ dynamic: true }) });
        const serverButton = new ButtonBuilder()
          .setLabel(t("moderation.prison_dm_btn", lang, { guild: interaction.guild.name }))
          .setStyle(ButtonStyle.Link)
          .setURL(`https://discord.com/channels/${interaction.guild.id}`);
        const row = new ActionRowBuilder().addComponents(serverButton);
        await targetUser.send({ embeds: [dmEmbed], components: [row] });
      } catch (err) {
      }
    } catch (error) {
      console.error("Error in unprison command:", error);
      await interaction.editReply(
        `${emojis.error} ${t("admin.cmd_error", lang)}`
      );
    }
  },
};
