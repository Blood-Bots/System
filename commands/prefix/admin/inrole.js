const configProvider = require('../../../systems/core/configProvider');
const { PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require("../../../utils/features/roleAccess");
const { t, getBotLang } = require("../../../utils/core/i18n");
const prefix = configProvider.get("PREFIX");

module.exports = {
  name: "inrole",
  description: "Lists all members having a specific role",
  aliases: ["rolelist", "members"],
  execute: async (client, message, args) => {
    const lang = getBotLang(configProvider);
    try {
      if (!message.guild) {
        return message.reply(
          `${emojis.error} **${t("admin.guild_only", lang)}**`
        );
      }
      if (!hasCommandAccess(message.member, "inrole")) {
        return;
      }
      if (!args[0]) {
        return message.reply(
          `${emojis.error} ${t("admin.inrole_specify_role", lang, { prefix })}`
        );
      }
      let role = message.mentions.roles.first();
      if (!role) {
        const roleId = args[0].replace(/[<@&>]/g, "");
        role = await message.guild.roles.fetch(roleId).catch(() => null);
      }
      if (!role) {
        return message.reply(`${emojis.error} ${t("admin.inrole_not_found", lang)}`);
      }
      const statusMsg = await message.reply(
        `${emojis.loading} ${t("admin.inrole_loading", lang)}`
      );
      if (message.guild.memberCount > message.guild.members.cache.size) {
        await message.guild.members.fetch().catch(() => { });
      }
      const membersWithRole = message.guild.members.cache.filter((member) =>
        member.roles.cache.has(role.id)
      );
      if (membersWithRole.size === 0) {
        return statusMsg.edit(
          `${emojis.error} ${t("admin.inrole_no_members", lang)}`
        );
      }

      const membersArray = Array.from(membersWithRole.values());
      const pageSize = 50;
      const pages = [];
      
      for (let i = 0; i < membersArray.length; i += pageSize) {
        const chunk = membersArray.slice(i, i + pageSize);
        pages.push(chunk.map((m) => `${m} (\`${m.id}\`)`).join("\n"));
      }

      let currentPage = 0;

      const generateEmbed = (page) => {
        return new EmbedBuilder()
          .setTitle(
            `${emojis.info} ${t("admin.inrole_embed_title", lang, { role: role.name, count: membersWithRole.size })}`
          )
          .setDescription(pages[page] || t("admin.inrole_empty", lang))
          .setColor(role.hexColor || "Blue")
          .setFooter({
            text: t("admin.inrole_footer", lang, { current: page + 1, total: pages.length, user: message.author.tag }),
            iconURL: message.author.displayAvatarURL({ dynamic: true }),
          })
          .setTimestamp();
      };

      if (pages.length === 1) {
        return statusMsg.edit({ content: null, embeds: [generateEmbed(0)] });
      }

      const getButtons = (page) => {
        return new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId("prev_page")
            .setLabel("◀")
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(page === 0),
          new ButtonBuilder()
            .setCustomId("next_page")
            .setLabel("▶")
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(page === pages.length - 1)
        );
      };

      await statusMsg.edit({
        content: null,
        embeds: [generateEmbed(0)],
        components: [getButtons(0)],
      });

      const collector = statusMsg.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: 5 * 60 * 1000,
      });

      collector.on("collect", async (i) => {
        if (i.user.id !== message.author.id) {
          return i.reply({
            content: `${emojis.error} ${t("admin.inrole_not_yours", lang)}`,
            ephemeral: true,
          });
        }

        if (i.customId === "prev_page") {
          currentPage--;
        } else if (i.customId === "next_page") {
          currentPage++;
        }

        await i.update({
          embeds: [generateEmbed(currentPage)],
          components: [getButtons(currentPage)],
        });
      });

      collector.on("end", async () => {
        const disabledButtons = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId("prev_page")
            .setLabel("◀")
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(true),
          new ButtonBuilder()
            .setCustomId("next_page")
            .setLabel("▶")
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(true)
        );
        await statusMsg.edit({ components: [disabledButtons] }).catch(() => {});
      });

    } catch (error) {
      console.error("Error in inrole command:", error);
      message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`).catch(() => {});
    }
  },
};
