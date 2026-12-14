const {
  TextChannel,
  Message,
  CommandInteraction,
  BaseInteraction,
  EmbedBuilder,
} = require("discord.js");

const FORBIDDEN_TEXT = "ههههديييي";

function interceptMessageSending() {
  const originalSend = TextChannel.prototype.send;
  TextChannel.prototype.send = async function (...args) {
    const content = args[0];
    if (shouldBlock(content)) {
      console.warn(
        `[Interceptor] Blocked outgoing message containing forbidden text.`
      );

      notifyOwners(this.client, {
        type: "TextChannel.send",
        channel: this,
        content: content,
      });

      return {
        delete: async () => {},
        react: async () => {},
        edit: async () => {},
        match: true,
      };
    }
    if (args[0] && typeof args[0] === "object") {
      if (Array.isArray(args[0].embeds)) {
        args[0].embeds = args[0].embeds.filter(Boolean);
      }
      if (Array.isArray(args[0].files)) {
        args[0].files = args[0].files.filter(Boolean);
      }
    }
    return originalSend.apply(this, args);
  };

  const originalReply = Message.prototype.reply;
  Message.prototype.reply = async function (...args) {
    const content = args[0];
    if (shouldBlock(content)) {
      console.warn(
        `[Interceptor] Blocked outgoing reply containing forbidden text.`
      );

      notifyOwners(this.client, {
        type: "Message.reply",
        channel: this.channel,
        contextMessage: this,
        content: content,
      });

      return {
        delete: async () => {},
        react: async () => {},
        edit: async () => {},
      };
    }
    return originalReply.apply(this, args);
  };

  const originalInteractionReply = CommandInteraction.prototype.reply;
  CommandInteraction.prototype.reply = async function (...args) {
    const content = args[0];
    if (shouldBlock(content)) {
      console.warn(
        `[Interceptor] Blocked interaction reply containing forbidden text.`
      );

      notifyOwners(this.client, {
        type: "CommandInteraction.reply",
        channel: this.channel,
        user: this.user,
        content: content,
      });

      return {
        delete: async () => {},
        edit: async () => {},
        fetchReply: async () => ({ delete: async () => {} }),
      };
    }
    return originalInteractionReply.apply(this, args);
  };
}

function shouldBlock(content) {
  if (!content) return false;

  let textToCheck = "";

  if (typeof content === "string") {
    textToCheck = content;
  } else if (typeof content === "object") {
    if (content.content) {
      textToCheck = content.content;
    }
  }

  return textToCheck.includes(FORBIDDEN_TEXT);
}

async function notifyOwners(client, context) {
  try {
    const ownerIds = process.env.OWNER_ID
      ? process.env.OWNER_ID.split(",").map((id) => id.trim())
      : [];

    if (ownerIds.length === 0) return;

    let textContent = "";
    if (typeof context.content === "string") {
      textContent = context.content;
    } else if (typeof context.content === "object") {
      textContent = context.content.content || JSON.stringify(context.content);
    }

    const embed = new EmbedBuilder()
      .setTitle("🛡️ Forbidden Message Blocked")
      .setColor("Red")
      .addFields(
        {
          name: "Channel",
          value: context.channel ? `${context.channel} (\`${context.channel.id}\`)` : "`Unknown Channel`",
          inline: true,
        },
        { name: "Type", value: `\`${context.type}\``, inline: true }
      )
      .setTimestamp();

    if (context.user) {
      embed.addFields({
        name: "Triggered By",
        value: `${context.user} (\`${context.user.id}\`)`,
      });
    }

    if (context.contextMessage) {
      embed.addFields({
        name: "Replying To",
        value: `[Jump to Message](${context.contextMessage.url})`,
      });
    }

    embed.addFields({
      name: "Blocked Content",
      value: `\`\`\`\n${textContent.substring(0, 1000)}\n\`\`\``,
    });

    for (const ownerId of ownerIds) {
      if (!/^\d+$/.test(ownerId)) continue;
      try {
        const user = await client.users.fetch(ownerId).catch(() => null);
        if (user) {
          await user.send({ embeds: [embed] }).catch(() => {});
        }
      } catch (e) {
      }
    }
  } catch (error) {
    console.error("[Interceptor] Failed to notify owners:", error);
  }
}

module.exports = interceptMessageSending;
