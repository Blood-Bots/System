const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
} = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require("../../../utils/features/roleAccess");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("inrole")
    .setDescription("Lists all members having a specific role")
    .addRoleOption((option) =>
      option
        .setName("role")
        .setDescription("The role to check")
        .setRequired(true)
    ),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    try {
      if (!interaction.guild) {
        return interaction.reply({
          content: `${emojis.error} **${t("admin.guild_only", lang)}**`,
          ephemeral: true,
        });
      }
      if (!hasCommandAccess(interaction.member, "inrole")) {
        return interaction.reply({
          content: `${emojis.error} **${t("moderation.who_no_perm", lang)}**`,
          ephemeral: true,
        });
      }
      const role = interaction.options.getRole("role");
      await interaction.deferReply();
      if (interaction.guild.memberCount > interaction.guild.members.cache.size) {
        await interaction.guild.members.fetch().catch(() => {});
      }
      const membersWithRole = interaction.guild.members.cache.filter((member) =>
        member.roles.cache.has(role.id)
      );
      if (membersWithRole.size === 0) {
        return interaction.followUp(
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
            text: t("admin.inrole_footer", lang, { current: page + 1, total: pages.length, user: interaction.user.tag }),
            iconURL: interaction.user.displayAvatarURL({ dynamic: true }),
          })
          .setTimestamp();
      };

      if (pages.length === 1) {
        return interaction.followUp({ embeds: [generateEmbed(0)] });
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

      const replyMsg = await interaction.followUp({
        embeds: [generateEmbed(0)],
        components: [getButtons(0)],
      });

      const collector = replyMsg.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: 5 * 60 * 1000,
      });

      collector.on("collect", async (i) => {
        if (i.user.id !== interaction.user.id) {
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
        await interaction.editReply({ components: [disabledButtons] }).catch(() => {});
      });

    } catch (error) {
      console.error("Error in inrole slash command:", error);
      await interaction.followUp(
        `${emojis.error} ${t("admin.cmd_error", lang)}`
      ).catch(() => {});
    }
  },
};
