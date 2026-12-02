const snipeCache = new Map();

function setSnipe(message) {
  if (!message) return;
  const guild = message.guild;
  const channel = message.channel;
  const author = message.author;
  if (!guild || !channel || !author || author.bot) return;

  if (
    message.mentions?.everyone ||
    message.content?.includes("@everyone") ||
    message.content?.includes("@here") ||
    (message.mentions?.roles && message.mentions.roles.size > 0) ||
    /<@&\d+>/.test(message.content || "")
  ) {
    return;
  }

  const attachments = message.attachments
    ? [...message.attachments.values()]
      .map((attachment) => attachment.url)
      .filter((url) => typeof url === "string" && /^https?:\/\//i.test(url))
    : [];
  const content = typeof message.content === "string" ? message.content : "";

  if (!content && attachments.length === 0) return;

  snipeCache.set(channel.id, {
    content,
    author: {
      displayName: message.member?.displayName || author.displayName || author.username,
      id: author.id,
      avatarURL: author.displayAvatarURL ? author.displayAvatarURL({ extension: "png", size: 256 }) : null,
    },
    timestamp: message.createdTimestamp,
    attachments,
  });
}

function getSnipe(channelId) {
  return snipeCache.get(channelId) || null;
}

module.exports = {
  setSnipe,
  getSnipe,
};
