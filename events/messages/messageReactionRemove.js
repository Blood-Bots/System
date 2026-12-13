const CustomEmbed = require('../../models/features/CustomEmbed');

function matchEmoji(reactionEmoji, configuredEmoji) {
  if (!configuredEmoji) return false;
  const clean = configuredEmoji.trim();
  if (reactionEmoji.id && clean.includes(reactionEmoji.id)) return true;
  if (reactionEmoji.name && clean === reactionEmoji.name) return true;
  if (reactionEmoji.toString() === clean) return true;
  return false;
}

module.exports = {
  name: 'messageReactionRemove',
  async execute(reaction, user) {
    if (user.bot) return;
    if (reaction.partial) {
      await reaction.fetch().catch(() => {});
    }
    const message = reaction.message;
    if (!message?.guild) return;

    const panel = await CustomEmbed.findOne({
      guildId: message.guild.id,
      messageId: message.id,
    }).lean();
    if (!panel || !Array.isArray(panel.reactionRoles) || !panel.reactionRoles.length) return;

    const match = panel.reactionRoles.find((rr) => matchEmoji(reaction.emoji, rr.emoji));
    if (!match || !match.roleId) return;

    const member = await message.guild.members.fetch(user.id).catch(() => null);
    if (!member) return;
    await member.roles.remove(match.roleId).catch(() => {});
  },
};

