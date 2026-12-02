const AutoReply = require('../../models/automation/AutoReply');
const path = require("path");
const fs = require("fs");
const { hasBypass } = require('../../utils/features/roleAccess');
async function safeReply(message, text) {
  try {
    await message.reply({ content: text });
  } catch (error) {
    if (error.code === 50035 || error.code === 10008) {
      await message.channel.send({ content: text }).catch(() => {});
    } else {
      throw error;
    }
  }
}

async function checkAutoResponse(message) {
  try {
    if (message.author.bot || !message.guild) return false;

    const content = message.content.trim();

    const escapedContent = content.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const replyConfig = await AutoReply.findOne({
      guildId: message.guild.id,
      trigger: { $regex: new RegExp(`^${escapedContent}$`, "i") },
    });

    if (!replyConfig) return false;

    if (replyConfig.allowedRoles && replyConfig.allowedRoles.length > 0) {

      const hasRole = replyConfig.allowedRoles.some((roleId) =>
        message.member.roles.cache.has(roleId)
      );
      if (!hasRole && !hasBypass(message.member)) {
        return false;
      }
    }



    const responseText = replyConfig.response;

    if (responseText.length <= 2000) {
      await safeReply(message, responseText);
    } else {
      const chunks = [];
      let currentText = responseText;

      while (currentText.length > 0) {
        let cutIndex = 1900;
        if (currentText.length > cutIndex) {
          const lastNewline = currentText.lastIndexOf("\n", cutIndex);
          const lastSpace = currentText.lastIndexOf(" ", cutIndex);
          if (lastNewline > 500) cutIndex = lastNewline;
          else if (lastSpace > 500) cutIndex = lastSpace;
        }

        chunks.push(currentText.substring(0, cutIndex).trim());
        currentText = currentText.substring(cutIndex).trim();
      }

      for (const chunk of chunks) {
        if (chunk) {
          await safeReply(message, chunk);
        }
      }
    }

    return true;
  } catch (error) {
    console.error("[Auto Responses] Error:", error);
    return false;
  }
}

module.exports = { checkAutoResponse };
