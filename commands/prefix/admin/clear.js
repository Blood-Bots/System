const configProvider = require('../../../systems/core/configProvider');
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require('../../../utils/features/roleAccess');
const { t, getBotLang } = require('../../../utils/core/i18n');
const prefix = configProvider.get("PREFIX");
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    if (!message.guild) {
      return message.reply(`${emojis.error} ${t("admin.guild_only", lang)}`);
    }
    if (!hasCommandAccess(message.member, "clear")) {
      return;
    }
    let amountOption = null;
    let targetUser = null;
    for (const arg of args) {
      const isMention = arg.startsWith("<@") && arg.endsWith(">");
      const isLongNumeric = /^\d{17,20}$/.test(arg);
      if (isMention || isLongNumeric) {
        const user =
          message.mentions.users.first() ||
          (await client.users.fetch(arg.replace(/[<@!>]/g, "")).catch(() => null));
        if (user && !targetUser) {
          targetUser = user;
          continue; 
        }
      }
      const parsedAmount = parseInt(arg);
      if (!isNaN(parsedAmount) && amountOption === null && !isLongNumeric) {
        amountOption = parsedAmount;
      }
    }
    const isDeleteAll = amountOption === null && targetUser;
    let amount = amountOption || 100;
    if (amountOption !== null && (amountOption < 1 || amountOption > 100)) {
      return message.reply(
        `${emojis.error} ${t("admin.clear_invalid_amount", lang, { prefix })}`
      );
    }
    message.delete().catch(() => {});
    let messagesToDelete = [];
    let lastId = null;
    const MAX_SCAN_DEPTH = 5; 
    let scanCount = 0;
    const MAX_USER_MESSAGES = 100;
    while (messagesToDelete.length < (isDeleteAll ? MAX_USER_MESSAGES : amount) && scanCount < MAX_SCAN_DEPTH) {
      const options = { limit: 100 };
      if (lastId) options.before = lastId;
      const fetchedBatch = await message.channel.messages.fetch(options).catch(() => null);
      if (!fetchedBatch || fetchedBatch.size === 0) break;
      scanCount++;
      let filteredBatch = fetchedBatch.filter((msg) => msg.id !== message.id);
      if (targetUser) {
        filteredBatch = filteredBatch.filter((msg) => msg.author.id === targetUser.id);
      }
      messagesToDelete.push(...filteredBatch.values());
      lastId = fetchedBatch.last().id;
      if (!isDeleteAll && messagesToDelete.length >= amount) break;
      if (fetchedBatch.size < 100) break;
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
        const bulkDeleted = await message.channel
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
      return message.reply(
        `${emojis.error} ${t("admin.clear_none", lang, { target: targetSuffix })}`
      );
    }
    const successText = `${emojis.success} ${t("admin.clear_success", lang, { count: deletedCount, target: targetSuffix })}`;
    const reply = await message
      .reply(successText)
      .catch(() => message.channel.send(successText));
    setTimeout(() => {
      reply?.delete().catch(() => {});
    }, 2000);
  } catch (error) {
    console.error("Error in clear command:", error);
    await message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
  }
}
module.exports = {
  name: "clear",
  description: "مسح عدد معين من الرسائل",
  execute,
};
