const {
  SlashCommandBuilder,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
  ComponentType,
} = require("discord.js");
const emojis = require("../../../data/emojis");
const InviteJoin = require("../../../models/guild/InviteJoin");
const InviteStats = require("../../../models/guild/InviteStats");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");

function buildPages(joins) {
  const PER_PAGE = 15;
  const pages = [];
  for (let i = 0; i < joins.length; i += PER_PAGE) {
    pages.push(joins.slice(i, i + PER_PAGE));
  }
  return pages;
}

function buildPanel({ requesterId, targetId, total, net, pages, pageIndex }) {
  const lang = getBotLang(configProvider);
  const page = pages[pageIndex] || [];
  const startIndex = pageIndex * 15;

  const list =
    page.length === 0
      ? `${emojis.info} ${t("general.invites_empty", lang)}`
      : page
          .map((j, idx) => {
            const n = startIndex + idx + 1;
            const ts = j.joinedAt ? `<t:${Math.floor(new Date(j.joinedAt).getTime() / 1000)}:R>` : "";
            return `${n}. <@${j.inviteeId}> (${j.inviteeId})${ts ? ` - ${ts}` : ""}`;
          })
          .join("\n");

  const header =
    `# ${emojis.info} ${t("general.invites_title", lang)}\n\n` +
    `${t("general.invites_user", lang)} <@${targetId}> (${targetId})\n` +
    `${t("general.invites_net", lang)} **${net}**\n` +
    `${t("general.invites_in_server", lang)} **${total}**\n` +
    `${t("general.invites_page", lang)} ${pages.length === 0 ? 0 : pageIndex + 1}/${Math.max(1, pages.length)}\n\n` +
    list +
    `\n\n${t("general.requested_by", lang, { user: `<@${requesterId}>` })}`;

  const textDisplay = new TextDisplayBuilder().setContent(header);

  const buttonRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("invites_prev")
      .setEmoji(emojis.previous)
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(pageIndex === 0),
    new ButtonBuilder()
      .setCustomId("invites_next")
      .setEmoji(emojis.next)
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(pageIndex >= pages.length - 1)
  );

  const container = new ContainerBuilder()
    .addTextDisplayComponents(textDisplay)
    .addActionRowComponents(buttonRow);

  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
    allowedMentions: { parse: [] },
  };
}

async function slashExecute(interaction) {
  const lang = getBotLang(configProvider);
  try {
    if (!interaction.guild) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.guild_only", lang)}`,
        flags: MessageFlags.Ephemeral,
      });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const targetUser = interaction.options.getUser("user") || interaction.user;
    const guildId = interaction.guild.id;
    const inviterId = targetUser.id;

    const [joins, stats] = await Promise.all([
      InviteJoin.find({ guildId, inviterId, active: true })
        .sort({ joinedAt: -1 })
        .lean(),
      InviteStats.findOne({ guildId, inviterId }).lean(),
    ]);

    const count = joins.length;
    const net = stats?.invites ?? count;

    const pages = buildPages(joins);

    const response = await interaction.editReply(
      buildPanel({
        requesterId: interaction.user.id,
        targetId: targetUser.id,
        total: count,
        net,
        pages,
        pageIndex: 0,
      })
    );

    let currentPage = 0;
    const collector = response.createMessageComponentCollector({
      componentType: ComponentType.Button,
      filter: (i) => i.user.id === interaction.user.id,
      time: 5 * 60 * 1000,
    });

    collector.on("collect", async (i) => {
      if (i.customId === "invites_prev") currentPage = Math.max(0, currentPage - 1);
      if (i.customId === "invites_next") currentPage = Math.min(pages.length - 1, currentPage + 1);

      await i
        .update(
          buildPanel({
            requesterId: interaction.user.id,
            targetId: targetUser.id,
            total: count,
            net,
            pages,
            pageIndex: currentPage,
          })
        )
        .catch(() => {});
    });

    collector.on("end", async () => {
      await interaction.editReply({ components: [] }).catch(() => {});
    });
  } catch (error) {
    console.error("Error in invites slash command:", error);
    if (interaction.replied || interaction.deferred) {
      return interaction.editReply({
        content: `${emojis.error} ${t("admin.cmd_error", lang)}`,
        components: [],
      }).catch(() => {});
    }
    return interaction.reply({
      content: `${emojis.error} ${t("admin.cmd_error", lang)}`,
      flags: MessageFlags.Ephemeral,
    });
  }
}

const data = new SlashCommandBuilder()
  .setName("invites")
  .setDescription("يعرض الناس اللي دخلت بإنفايتات عضو ولسه موجودة في السيرفر")
  .addUserOption((opt) =>
    opt
      .setName("user")
      .setDescription("العضو (اختياري - لو سيبتها فاضية بيجيب بتاعتك)")
      .setRequired(false)
  );

module.exports = { slashExecute, data };
