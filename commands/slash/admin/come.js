const { PermissionFlagsBits, SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require("discord.js");
const { hasCommandAccess } = require('../../../utils/features/roleAccess');
const emojis = require("../../../data/emojis");
const path = require("path");
const fs = require("fs");
const { BLACKLISTED_CHANNELS } = require("../../../config/rolePermissions");
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
const cooldowns = new Map();
const COOLDOWN_DURATION = 2 * 60 * 1000; 
async function slashExecute(interaction) {
  const lang = getBotLang(configProvider);
  try {
    if (!interaction.guild) {
      return interaction.reply({
        content: `${emojis.error} ${t('admin.guild_only', lang)}`,
      });
    }
    const owners = configProvider.getArray("OWNER_ID");
    const isOwner = owners.includes(interaction.user.id);
    const blacklistedChannels = configProvider.getArray("BLACKLISTED_CHANNELS");
    const isChannelBlacklisted = blacklistedChannels.includes(interaction.channelId) || BLACKLISTED_CHANNELS.includes(interaction.channelId);
    if (isChannelBlacklisted && !isOwner) {
      return interaction.reply({
        content: `${emojis.error} ${t('admin.come_blacklisted_channel', lang)}`,
        ephemeral: true,
      });
    }
    if (cooldowns.has(interaction.user.id) && !isOwner) {
      const expirationTime =
        cooldowns.get(interaction.user.id) + COOLDOWN_DURATION;
      if (Date.now() < expirationTime) {
        const timeLeft = (expirationTime - Date.now()) / 1000;
        return interaction.reply({
          content: `${emojis.error} ${t('admin.come_cooldown', lang, { seconds: timeLeft.toFixed(1) })}`,
          ephemeral: true,
        });
      }
    }
    if (!isOwner) {
      cooldowns.set(interaction.user.id, Date.now());
    }
    const comeRoles = configProvider.getArray("COME_ROLE_ID");
    const hasComeRole = comeRoles.length > 0 && interaction.member?.roles.cache.some(r => comeRoles.includes(r.id));
    const hasAccess = hasCommandAccess(interaction.member, "come") || hasComeRole;
    if (!hasAccess && !isOwner) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.come_no_perm", lang)}`,
      });
    }
    const targetUser = interaction.options.getUser("user");
    if (!targetUser) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.come_specify_user", lang)}`,
      });
    }
    if (targetUser.id === interaction.user.id) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.come_self", lang)}`,
      });
    }
    if (targetUser.id === interaction.client.user.id) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.come_bot", lang)}`,
      });
    }
    let inviteLink = configProvider.get("SERVER_INVITE_LINK");
    if (!inviteLink) {
      try {
        const channel =
          interaction.guild.channels.cache.find(
            (ch) =>
              ch.type === 0 &&
              interaction.guild.members.me
                .permissionsIn(ch)
                .has(["CreateInstantInvite", "ViewChannel"])
          ) || interaction.channel;
        if (channel) {
          const invite = await channel.createInvite({
            maxAge: 0,
            maxUses: 0,
            unique: false,
          });
          inviteLink = `https://discord.gg/${invite.code}`;
        } else {
          inviteLink = "https://discord.gg/";
        }
      } catch (error) {
        console.error("Error creating invite:", error);
        inviteLink = "https://discord.gg/";
      }
    }
    const channelMention = `<#${interaction.channelId}>`;
    const dmContent = `${targetUser}\n${t("admin.come_dm", lang, { channelEmoji: emojis.channel, channel: channelMention, sentByEmoji: emojis.sentBy, sender: interaction.user.tag })}`;
    const container = new ContainerBuilder().addTextDisplayComponents(
      new TextDisplayBuilder().setContent(dmContent)
    );
    try {
      await targetUser.send({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
      });
      await targetUser.send(inviteLink);
      await interaction.reply({
        content: `${emojis.success} ${t("admin.come_sent", lang)}`,
      });
    } catch (error) {
      const userLine = t("admin.come_dm_user", lang, { user: targetUser.tag });
      const titleLine = t("admin.come_dm_failed_title", lang);
      if (error.code === 50007) {
        await interaction.reply({
          content: `${emojis.error} ${titleLine}\n\n> ${emojis.channel} ${userLine}\n\n> ${emojis.sentBy} ${t("admin.come_dm_reason_closed", lang)}`,
          ephemeral: true,
        });
      } else if (error.code === 50001) {
        await interaction.reply({
          content: `${emojis.error} ${titleLine}\n\n> ${emojis.channel} ${userLine}\n\n> ${emojis.sentBy} ${t("admin.come_dm_reason_unreachable", lang)}`,
          ephemeral: true,
        });
      } else {
        await interaction.reply({
          content: `${emojis.error} ${titleLine}\n\n> ${emojis.channel} ${userLine}\n\n> ${emojis.sentBy} ${t("admin.come_dm_reason_error", lang)}`,
        });
      }
    }
  } catch (error) {
    console.error("Error in come slash command:", error);
    await interaction.reply({
      content: `${emojis.error} ${t("admin.cmd_error", lang)}`,
    });
  }
}
const data = new SlashCommandBuilder()
  .setName("come")
  .setDescription("إرسال دعوة في الخاص لمستخدم")
  .addUserOption((option) =>
    option
      .setName("user")
      .setDescription("المستخدم المراد دعوته")
      .setRequired(true)
  );
module.exports = { slashExecute, data };
