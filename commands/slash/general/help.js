const {
  SlashCommandBuilder,
  MessageFlags,
  EmbedBuilder,
} = require("discord.js");
const fs = require("fs");
const path = require("path");
const emojis = require("../../../data/emojis");
const { buildHelpPanel } = require("../../../ui/containers/helpPanel");
const { attachV2Handler } = require("../../../handlers/v2Handler");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
async function slashExecute(interaction) {
  const lang = getBotLang(configProvider);
  try {
    const categories = [
      {
        id: "general",
        label: t("general.help_cat_general", lang),
        emoji: emojis.logo,
        description: t("general.help_cat_general", lang),
        path: "general",
      },
      {
        id: "admin",
        label: t("general.help_cat_admin", lang),
        emoji: emojis.supportAdmin,
        description: t("general.help_cat_admin", lang),
        path: "admin",
      },
      {
        id: "premium",
        label: t("general.help_cat_premium", lang),
        emoji: emojis.nitroTiers?.starter,
        description: t("general.help_cat_premium", lang),
        path: "premium",
      },
      {
        id: "owner",
        label: t("general.help_cat_owner", lang),
        emoji: emojis.owner,
        description: t("general.help_cat_owner", lang),
        path: "owner",
      },
      {
        id: "system",
        label: t("general.help_cat_system", lang),
        emoji: emojis.system,
        description: t("general.help_cat_system", lang),
        path: "system",
      },
      {
        id: "moderation",
        label: t("general.help_cat_moderation", lang),
        emoji: emojis.moderation,
        description: t("general.help_cat_moderation", lang),
        path: "moderation",
      },
      {
        id: "giveaway",
        label: t("general.help_cat_giveaway", lang),
        emoji: emojis.giveaway,
        description: t("general.help_cat_giveaway", lang),
        path: "giveaway",
      },
      {
        id: "greet",
        label: t("general.help_cat_greet", lang),
        emoji: emojis.greet,
        description: t("general.help_cat_greet", lang),
        path: "greet",
      },
      {
        id: "staff",
        label: t("general.help_cat_staff", lang),
        emoji: emojis.staff || "👮",
        description: t("general.help_cat_staff", lang),
        path: "staff",
      },
      {
        id: "tickets",
        label: t("general.help_cat_tickets", lang),
        emoji: emojis.ticket,
        description: t("general.help_cat_tickets", lang),
        path: "tickets",
      },
    ];
    const getCommands = (categoryPath) => {
      const dirPath = path.join(
        __dirname,
        `../../../commands/slash/${categoryPath}`
      );
      if (!fs.existsSync(dirPath)) return [];
      return fs
        .readdirSync(dirPath)
        .filter((file) => file.endsWith(".js"))
        .map((file) => {
          const cmd = require(path.join(dirPath, file));
          return {
            name: cmd.data
              ? `/${cmd.data.name}`
              : `/${file.replace(".js", "")}`,
            description: cmd.data?.description || t("general.help_no_desc_cmd", lang),
          };
        });
    };
    categories.forEach((cat) => {
      const cmds = getCommands(cat.path);
      cat.commands = cmds.length > 0 ? cmds : t("ui.help_no_cmds", lang);
    });
    const panel = buildHelpPanel(categories, null, {
      user: interaction.user,
      client: interaction.client,
    });
    const payload = {
      ...panel,
      flags: (panel.flags || 0) | MessageFlags.Ephemeral,
    };
    const response = await interaction.reply(payload);
    let currentCategory = null;
    let currentPage = 0;

    attachV2Handler({
      message: response,
      allowedCustomIds: ["help_category_select", "help_page_prev", "help_page_next"],
      onRoute: async (i) => {
        if (i.user.id !== interaction.user.id) {
          await i.reply({
            content: t("general.help_not_yours", lang),
            ephemeral: true,
          });
          return null;
        }
        if (i.customId === "help_category_select") {
          const selectedId = i.values[0];
          currentCategory = categories.find((c) => c.id === selectedId) || null;
          currentPage = 0;
        } else if (i.customId === "help_page_prev") {
          currentPage = Math.max(0, currentPage - 1);
        } else if (i.customId === "help_page_next") {
          currentPage = currentPage + 1;
        }
        const newPanel = buildHelpPanel(categories, currentCategory, {
          user: interaction.user,
          client: interaction.client,
          page: currentPage,
        });
        return {
          ...newPanel,
          flags: (newPanel.flags || 0) | MessageFlags.Ephemeral,
        };
      },
    });
  } catch (error) {
    console.error("Error in help command:", error);
    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: `${emojis.error} An error occurred while executing the command.`,
        ephemeral: true,
      });
    }
  }
}
const data = new SlashCommandBuilder()
  .setName("help")
  .setDescription("Show available commands and bot information");
module.exports = { slashExecute, data };
