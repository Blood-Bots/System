const { SlashCommandBuilder } = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require('../../../utils/features/roleAccess');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
async function slashExecute(interaction) {
  const lang = getBotLang(configProvider);
  try {
    if (!interaction.guild) {
      return interaction.reply({
        content: `${emojis.error} ${t('admin.guild_only', lang)}`,
        ephemeral: true,
      });
    }
    if (!hasCommandAccess(interaction.member, "clear")) {
      return interaction.reply({
        content: `${emojis.error} ${t('moderation.who_no_perm', lang)}`,
        ephemeral: true,
      });
    }
    const amountOption = interaction.options.getInteger("amount");
    const targetUser = interaction.options.getUser("user");
    let amount = amountOption || 100;
    const isDeleteAll = !amountOption && targetUser;
    if (amountOption && (amountOption < 1 || amountOption > 100)) {
      return interaction.reply({
        content: `${emojis.error} ${t('admin.clear_invalid_amount', lang, { prefix: '/' })}`,
        ephemeral: true,
      });
    }
    await interaction.deferReply({ ephemeral: true });
    let messagesToDelete = [];
    let lastId = null;
    const MAX_SCAN = 500;
    const MAX_USER_MESSAGES = 100;
    while (messagesToDelete.length < (isDeleteAll ? MAX_USER_MESSAGES : amount)) {
      const options = { limit: 100 };
      if (lastId) options.before = lastId;
      const fetchedBatch = await interaction.channel.messages.fetch(options).catch(() => null);
      if (!fetchedBatch || fetchedBatch.size === 0) break;
      let filteredBatch = fetchedBatch;
      if (targetUser) {
        filteredBatch = fetchedBatch.filter((msg) => msg.author.id === targetUser.id);
      }
      messagesToDelete.push(...filteredBatch.values());
      const totalScanned = lastId ? undefined : fetchedBatch.size; 
      lastId = fetchedBatch.last().id;
      if (!isDeleteAll && messagesToDelete.length >= amount) break;
      if (fetchedBatch.size < 100) break; 
      if (messagesToDelete.length >= (isDeleteAll ? MAX_USER_MESSAGES : amount)) break;
      if (messagesToDelete.length > 0 || lastId) {
      }
    }
    if (isDeleteAll && messagesToDelete.length > MAX_USER_MESSAGES) {
      messagesToDelete = messagesToDelete.slice(0, MAX_USER_MESSAGES);
    } else if (!isDeleteAll) {
      messagesToDelete = messagesToDelete.slice(0, amount);
    }
    const twoWeeksAgo = Date.now() - 14 * 24 * 60 * 60 * 1000;
    const messagesToBulkDelete = [];
    const oldMessages = [];
    messagesToDelete.forEach((msg) => {
      if (msg.createdTimestamp > twoWeeksAgo) {
        messagesToBulkDelete.push(msg);
      } else {
        oldMessages.push(msg);
      }
    });
    let deletedCount = 0;
    if (messagesToBulkDelete.length > 0) {
      for (let i = 0; i < messagesToBulkDelete.length; i += 100) {
        const chunk = messagesToBulkDelete.slice(i, i + 100);
        const bulkDeleted = await interaction.channel
          .bulkDelete(chunk, true)
          .catch(() => null);
        if (bulkDeleted) {
          deletedCount += bulkDeleted.size;
        }
      }
    }
    if (oldMessages.length > 0) {
      for (const msg of oldMessages) {
        try {
          await msg.delete();
          deletedCount++;
          await new Promise((resolve) => setTimeout(resolve, 150));
        } catch (error) {
        }
      }
    }
    const targetSuffix = targetUser ? t("admin.clear_from_user", lang, { user: targetUser.tag }) : "";
    if (deletedCount === 0) {
      return interaction.editReply({
        content: `${emojis.error} ${t("admin.clear_none", lang, { target: targetSuffix })}`,
      });
    }
    const reply = await interaction.editReply({
      content: `${emojis.success} ${t("admin.clear_success", lang, { count: deletedCount, target: targetSuffix })}`,
    });
    setTimeout(() => {
      interaction.deleteReply().catch(() => {});
    }, 3000);
  } catch (error) {
    console.error("Error in clear slash command:", error);
    const errorMsg = {
      content: `${emojis.error} ${t("admin.cmd_error", lang)}`,
      ephemeral: true,
    };
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply(errorMsg).catch(() => {});
    } else {
      await interaction.reply(errorMsg).catch(() => {});
    }
  }
}
const data = new SlashCommandBuilder()
  .setName("clear")
  .setDescription("مسح رسائل من القناة")
  .addIntegerOption((option) =>
    option
      .setName("amount")
      .setDescription("عدد الرسائل المراد حذفها (1-100) - افتراضي: 100")
      .setRequired(false)
      .setMinValue(1)
      .setMaxValue(100)
  )
  .addUserOption((option) =>
    option
      .setName("user")
      .setDescription("المستخدم المراد حذف رسائله")
      .setRequired(false)
  );
module.exports = { slashExecute, data };
