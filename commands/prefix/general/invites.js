const {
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

function buildLoadingPanel() {
  const lang = getBotLang(configProvider);
  const textDisplay = new TextDisplayBuilder().setContent(
    `# ${emojis.loading} ${t("general.invites_title", lang)}\n\n${t("general.invites_loading", lang)}`
  );
  const container = new ContainerBuilder().addTextDisplayComponents(textDisplay);
  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] },
  };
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
      .setCustomId("invites_prefix_prev")
      .setEmoji(emojis.previous)
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(pageIndex === 0),
    new ButtonBuilder()
      .setCustomId("invites_prefix_next")
      .setEmoji(emojis.next)
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(pageIndex >= pages.length - 1)
  );

  const container = new ContainerBuilder()
    .addTextDisplayComponents(textDisplay)
    .addActionRowComponents(buttonRow);

  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] },
  };
}

async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    if (!message.guild) {
      return message.reply(`${emojis.error} ${t("admin.guild_only", lang)}`);
    }

    const mentioned = message.mentions.users.first();
    let targetIdRaw;

    if (mentioned) {
      targetIdRaw = mentioned.id;
    } else if (args[0]) {
      targetIdRaw = args[0].replace(/[<@!>]/g, "");
    } else if (message.reference) {
      try {
        const repliedMsg = await message.channel.messages.fetch(message.reference.messageId);
        targetIdRaw = repliedMsg.author.id;
      } catch (e) {
        targetIdRaw = message.author.id;
      }
    } else {
      targetIdRaw = message.author.id;
    }

    const targetId = /^\d{17,20}$/.test(targetIdRaw) ? targetIdRaw : message.author.id;

    const loadingMsg = await message.reply(buildLoadingPanel());

    const guildId = message.guild.id;
    const inviterId = targetId;

    const [joins, stats] = await Promise.all([
      InviteJoin.find({ guildId, inviterId, active: true })
        .sort({ joinedAt: -1 })
        .lean(),
      InviteStats.findOne({ guildId, inviterId }).lean(),
    ]);

    const total = joins.length;
    const net = typeof stats?.invites === "number" ? stats.invites : total;
    const pages = buildPages(joins);

    const response = await loadingMsg.edit(
      buildPanel({
        requesterId: message.author.id,
        targetId,
        total,
        net,
        pages,
        pageIndex: 0,
      })
    );

    let currentPage = 0;
    const collector = response.createMessageComponentCollector({
      componentType: ComponentType.Button,
      filter: (i) => i.user.id === message.author.id,
      time: 5 * 60 * 1000,
    });

    collector.on("collect", async (i) => {
      if (i.customId === "invites_prefix_prev") currentPage = Math.max(0, currentPage - 1);
      if (i.customId === "invites_prefix_next") currentPage = Math.min(pages.length - 1, currentPage + 1);
      await i
        .update(
          buildPanel({
            requesterId: message.author.id,
            targetId,
            total,
            net,
            pages,
            pageIndex: currentPage,
          })
        )
        .catch(() => { });
    });

    collector.on("end", async () => {
      await response.edit({ components: [] }).catch(() => { });
    });
  } catch (error) {
    console.error("Error in invites command:", error);
    return message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
  }
}

module.exports = {
  name: "invites",
  description: "يعرض الناس اللي دخلت بإنفايتك ولسه موجودة في السيرفر",
  execute,
};
