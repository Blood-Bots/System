const {
  EmbedBuilder,
  PermissionFlagsBits,
  AuditLogEvent,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
  SlashCommandBuilder,
} = require("discord.js");
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
const eventKeyMap = {
  [AuditLogEvent.ChannelCreate]: "ChannelCreate",
  [AuditLogEvent.ChannelDelete]: "ChannelDelete",
  [AuditLogEvent.ChannelUpdate]: "ChannelUpdate",
  [AuditLogEvent.RoleCreate]: "RoleCreate",
  [AuditLogEvent.RoleDelete]: "RoleDelete",
  [AuditLogEvent.RoleUpdate]: "RoleUpdate",
  [AuditLogEvent.EmojiCreate]: "EmojiCreate",
  [AuditLogEvent.EmojiDelete]: "EmojiDelete",
  [AuditLogEvent.EmojiUpdate]: "EmojiUpdate",
  [AuditLogEvent.GuildUpdate]: "GuildUpdate",
  [AuditLogEvent.InviteCreate]: "InviteCreate",
  [AuditLogEvent.InviteDelete]: "InviteDelete",
  [AuditLogEvent.MemberKick]: "MemberKick",
  [AuditLogEvent.MemberBanAdd]: "MemberBanAdd",
  [AuditLogEvent.MemberBanRemove]: "MemberBanRemove",
  [AuditLogEvent.MemberUpdate]: "MemberUpdate",
  [AuditLogEvent.MemberRoleUpdate]: "MemberRoleUpdate",
  [AuditLogEvent.MessageDelete]: "MessageDelete",
  [AuditLogEvent.MessageBulkDelete]: "MessageBulkDelete",
  [AuditLogEvent.WebhookCreate]: "WebhookCreate",
  [AuditLogEvent.WebhookDelete]: "WebhookDelete",
  [AuditLogEvent.WebhookUpdate]: "WebhookUpdate",
  [AuditLogEvent.StageInstanceCreate]: "StageInstanceCreate",
  [AuditLogEvent.StageInstanceDelete]: "StageInstanceDelete",
  [AuditLogEvent.ThreadCreate]: "ThreadCreate",
  [AuditLogEvent.ThreadDelete]: "ThreadDelete",
  [AuditLogEvent.ThreadUpdate]: "ThreadUpdate",
  [AuditLogEvent.GuildScheduledEventCreate]: "GuildScheduledEventCreate",
  [AuditLogEvent.GuildScheduledEventDelete]: "GuildScheduledEventDelete",
};
async function slashExecute(interaction) {
  const lang = getBotLang(configProvider);
  try {
    if (!interaction.guild) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.guild_only", lang)}`,
        ephemeral: true,
      });
    }
    if (
      !interaction.member?.permissions.has(PermissionFlagsBits.Administrator)
    ) {
      return interaction.reply({
        content: `${emojis.error} ${t("system.perm_admin_only", lang)}`,
        ephemeral: true,
      });
    }
    const targetUser = interaction.options.getUser("user");
    await interaction.deferReply();
    const fetchLimit = 100;
    const batches = 3;
    let executorEntries = [];
    let targetedEntries = [];
    let lastExecutorId = null;
    let lastTargetedId = null;
    for (let i = 0; i < batches; i++) {
      const [execBatch, targetBatch] = await Promise.all([
        interaction.guild.fetchAuditLogs({
          limit: fetchLimit,
          executor: targetUser,
          before: lastExecutorId,
        }),
        interaction.guild.fetchAuditLogs({
          limit: fetchLimit,
          targetId: targetUser.id,
          before: lastTargetedId,
        }),
      ]);
      if (execBatch.entries.size > 0) {
        executorEntries.push(...execBatch.entries.values());
        lastExecutorId = execBatch.entries.last().id;
      }
      if (targetBatch.entries.size > 0) {
        targetedEntries.push(...targetBatch.entries.values());
        lastTargetedId = targetBatch.entries.last().id;
      }
      if (
        execBatch.entries.size < fetchLimit &&
        targetBatch.entries.size < fetchLimit
      )
        break;
    }
    const combinedEntries = [...executorEntries, ...targetedEntries];
    const sortedLogs = [
      ...new Map(combinedEntries.map((e) => [e.id, e])).values(),
    ].sort((a, b) => b.createdTimestamp - a.createdTimestamp);
    if (sortedLogs.length === 0) {
      return interaction.editReply({
        content: `${emojis.info} ${t("system.log_none", lang)}`,
      });
    }
    const itemsPerPage = 8;
    const totalPages = Math.ceil(sortedLogs.length / itemsPerPage);
    let currentPage = 1;
    const generateEmbed = (page) => {
      const start = (page - 1) * itemsPerPage;
      const end = start + itemsPerPage;
      const currentLogs = sortedLogs.slice(start, end);
      const logList = currentLogs
        .map((entry) => {
          const evKey = eventKeyMap[entry.action];
          let action = evKey
            ? t(`system.log_ev_${evKey}`, lang)
            : t("system.log_unknown_action", lang, { action: entry.action });
          const isExecutor = entry.executorId === targetUser.id;
          if (entry.action === AuditLogEvent.MemberRoleUpdate) {
            const addChange = entry.changes.find((c) => c.key === "$add");
            const removeChange = entry.changes.find((c) => c.key === "$remove");
            if (addChange) {
              const roles = addChange.new
                .map((r) => `\`${r.name}\``)
                .join(", ");
              action = t("system.log_role_add", lang, { roles });
            } else if (removeChange) {
              const roles = removeChange.new
                .map((r) => `\`${r.name}\``)
                .join(", ");
              action = t("system.log_role_remove", lang, { roles });
            }
          }
          let logline = "";
          if (isExecutor) {
            const targetStr = entry.target
              ? ` (${
                  entry.target.tag ||
                  entry.target.name ||
                  entry.target.id ||
                  t("system.log_unknown_target", lang)
                })`
              : "";
            logline = `> ${emojis.success} ${t("system.log_did", lang, { action, target: targetStr })}`;
          } else {
            const executorStr = entry.executor
              ? t("system.log_by_exec", lang, { tag: entry.executor.tag })
              : "";
            logline = `> ${emojis.warn || emojis.warning} ${t("system.log_happened", lang, { action, exec: executorStr })}`;
          }
          const relTime = `<t:${Math.floor(entry.createdTimestamp / 1000)}:R>`;
          const absTime = `<t:${Math.floor(entry.createdTimestamp / 1000)}:F>`;
          return `${logline}\n> ↳ ${relTime} **-** ${absTime}`;
        })
        .join("\n\n");
      return new EmbedBuilder()
        .setAuthor({
          name: t("system.log_author", lang, { user: targetUser.tag }),
          iconURL: targetUser.displayAvatarURL({ dynamic: true }),
        })
        .setDescription(logList)
        .setColor("#2b2d31")
        .setThumbnail(interaction.guild.iconURL({ dynamic: true }))
        .setFooter({
          text: t("system.log_footer", getBotLang(configProvider), { page, total: totalPages, count: sortedLogs.length }),
          iconURL: interaction.client.user.displayAvatarURL(),
        })
        .setTimestamp();
    };
    const generateButtons = (page) => {
      const lang = getBotLang(configProvider);
      return new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("prev")
          .setLabel(t("general.roles_prev", lang))
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(page === 1),
        new ButtonBuilder()
          .setCustomId("next")
          .setLabel(t("general.roles_next", lang))
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(page === totalPages)
      );
    };
    const response = await interaction.editReply({
      embeds: [generateEmbed(currentPage)],
      components: [generateButtons(currentPage)],
    });
    const collector = response.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: 300000,
    });
    collector.on("collect", async (i) => {
      if (i.user.id !== interaction.user.id) {
        return i.reply({
          content: `${emojis.error} ${t("system.log_not_yours", lang)}`,
          ephemeral: true,
        });
      }
      if (i.customId === "prev") {
        currentPage--;
      } else if (i.customId === "next") {
        currentPage++;
      }
      await i.update({
        embeds: [generateEmbed(currentPage)],
        components: [generateButtons(currentPage)],
      });
    });
    collector.on("end", () => {
      interaction.editReply({ components: [] }).catch(() => null);
    });
  } catch (error) {
    console.error("Error in log slash command:", error);
    if (error.code === 50013) {
      return interaction.editReply({
        content: `${emojis.error} ${t("system.log_no_perm", lang)}`,
      });
    }
    await interaction.editReply({
      content: `${emojis.error} ${t("system.log_error", lang)}`,
    });
  }
}
const data = new SlashCommandBuilder()
  .setName("log")
  .setDescription("عرض سجل العمليات لمستخدم معين (Audit Log)")
  .addUserOption((option) =>
    option
      .setName("user")
      .setDescription("المستخدم المراد عرض سجله")
      .setRequired(true)
  );
module.exports = { slashExecute, data };
