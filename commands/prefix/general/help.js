const configProvider = require('../../../systems/core/configProvider');
const { MessageFlags } = require("discord.js");
const fs = require("fs");
const path = require("path");
const emojis = require("../../../data/emojis");
const { buildHelpPanel } = require("../../../ui/containers/helpPanel");
const { attachV2Handler } = require("../../../handlers/v2Handler");
const { t, getBotLang } = require("../../../utils/core/i18n");
let cachedPrefixCategories = null;
let lastCacheTime = 0;

function getCachedCategories() {
  const now = Date.now();
  if (cachedPrefixCategories && (now - lastCacheTime < 180000)) {
    return cachedPrefixCategories;
  }

  const lang = getBotLang(configProvider);
  const prefix = configProvider.get("PREFIX") || "$";
  const categories = [
    { id: "owner", label: t("general.help_cat_owner", lang), emoji: emojis.owner, description: t("general.help_cat_owner", lang), path: "owner" },
    { id: "system", label: t("general.help_cat_system", lang), emoji: emojis.system, description: t("general.help_cat_system", lang), path: "system" },
    { id: "moderation", label: t("general.help_cat_moderation", lang), emoji: emojis.moderation, description: t("general.help_cat_moderation", lang), path: "moderation" },
    { id: "general", label: t("general.help_cat_general", lang), emoji: emojis.logo, description: t("general.help_cat_general", lang), path: "general" },
    { id: "admin", label: t("general.help_cat_admin", lang), emoji: emojis.supportAdmin, description: t("general.help_cat_admin", lang), path: "admin" },
    { id: "premium", label: t("general.help_cat_premium", lang), emoji: emojis.nitroTiers?.starter, description: t("general.help_cat_premium", lang), path: "premium" },
    { id: "giveaway", label: t("general.help_cat_giveaway", lang), emoji: emojis.giveaway, description: t("general.help_cat_giveaway", lang), path: "giveaway" },
    { id: "greet", label: t("general.help_cat_greet", lang), emoji: emojis.greet, description: t("general.help_cat_greet", lang), path: "greet" },
    { id: "staff", label: t("general.help_cat_staff", lang), emoji: emojis.staff || "👮", description: t("general.help_cat_staff", lang), path: "staff" },
    { id: "tickets", label: t("general.help_cat_tickets", lang), emoji: emojis.ticket, description: t("general.help_cat_tickets", lang), path: "tickets" },
    { id: "protection", label: t("general.help_cat_protection", lang), emoji: emojis.shield || "🛡️", description: t("general.help_cat_protection", lang), path: "protection" },
    { id: "config", label: t("general.help_cat_config", lang), emoji: emojis.settings || "⚙️", description: t("general.help_cat_config", lang), path: "config" },
  ];

  categories.forEach((cat) => {
    const dirPath = path.join(__dirname, `../../../commands/prefix/${cat.path}`);
    if (!fs.existsSync(dirPath)) {
      cat.commands = t("ui.help_no_cmds", lang);
      return;
    }
    const files = fs.readdirSync(dirPath).filter((file) => file.endsWith(".js"));
    const cmds = files.map((file) => {
      try {
        const cmd = require(path.join(dirPath, file));
        const cmdName = file.replace(".js", "");
        return {
          name: `\`${prefix}${cmdName}\``,
          description: cmd.description || t("general.help_no_desc_cmd", lang),
        };
      } catch (e) {
        return null;
      }
    }).filter(Boolean);

    cat.commands = cmds.length > 0 ? cmds : t("ui.help_no_cmds", lang);
  });

  cachedPrefixCategories = categories;
  lastCacheTime = now;
  return categories;
}

async function execute(client, message, args) {
  try {
    const categories = getCachedCategories();
    const panel = buildHelpPanel(categories, null, {
      user: message.author,
      client: client,
    });
    const payload = {
      ...panel, 
      allowedMentions: { repliedUser: false },
    };

    const response = await message.reply(payload).catch(async () => {
      return await message.channel.send(payload).catch(() => null);
    });

    if (!response) return;

    let currentCategory = null;
    let currentPage = 0;

    attachV2Handler({
      message: response,
      allowedCustomIds: ["help_category_select", "help_page_prev", "help_page_next"],
      onRoute: async (interaction) => {
        if (interaction.user.id !== message.author.id) {
          await interaction.reply({
            content: t("general.help_not_yours", getBotLang(configProvider)),
            flags: MessageFlags.Ephemeral,
          }).catch(() => {});
          return null;
        }
        if (interaction.customId === "help_category_select") {
          const selectedId = interaction.values[0];
          currentCategory = categories.find((c) => c.id === selectedId) || null;
          currentPage = 0;
        } else if (interaction.customId === "help_page_prev") {
          currentPage = Math.max(0, currentPage - 1);
        } else if (interaction.customId === "help_page_next") {
          currentPage = currentPage + 1;
        }
        const newPanel = buildHelpPanel(categories, currentCategory, {
          user: message.author,
          client: client,
          page: currentPage,
        });
        return {
          ...newPanel,
        };
      },
    });
  } catch (error) {
    console.error("Error in prefix help command:", error);
    await message.reply(
      `${emojis.error} An error occurred while executing the command.`
    ).catch(() => {});
  }
}
module.exports = {
  name: "help",
  description: "عرض قائمة أوامر البوت",
  execute,
};

