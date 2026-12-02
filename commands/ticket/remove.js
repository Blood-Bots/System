const configProvider = require('../../systems/core/configProvider');
const {
  removeUserFromTicket,
  removeRoleFromTicket,
  getTicketData,
  canManageTicket,
} = require('../../systems/tickets/ticketSystem');
const emojis = require("../../data/emojis");
const { t, getBotLang } = require("../../utils/core/i18n");
const prefix = configProvider.get("PREFIX");
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    const channel = message.channel;
    const currentTicket = await getTicketData(channel);
    if (!currentTicket) {
      return message.reply(`${emojis.error} ${t("tickets.not_a_ticket", lang)}`).catch(() => null);
    }
    if (currentTicket.closed) {
      return message.reply(`${emojis.error} ${t("tickets.closed_cannot_remove", lang)}`).catch(() => null);
    }
    if (!canManageTicket(message.member, currentTicket, true)) {
      return message.reply(
        `${emojis.error} ${t("tickets.no_perm_remove", lang)}`
      ).catch(() => null);
    }
    if (!args[0]) {
      return message.reply(
        `${emojis.error} ${t("tickets.specify_user_or_role_remove", lang, { prefix })}`
      ).catch(() => null);
    }
    let hasReplied = false;
    const fakeInteraction = {
      channel: channel,
      user: message.author,
      member: message.member,
      guild: message.guild,
      client: client,
      get replied() {
        return hasReplied;
      },
      get deferred() {
        return false;
      },
      reply: async (options) => {
        const content = typeof options === "string" ? options : options.content || "";
        if (hasReplied) {
          return await channel.send(content).catch(() => null);
        }
        hasReplied = true;
        return await message.reply(content).catch(async (err) => {
          if (err.code === 50035 || err.code === 10008) {
            return await channel.send(content).catch(() => null);
          }
          throw err;
        });
      },
      followUp: async (options) => {
        const content = typeof options === "string" ? options : options.content || "";
        return await channel.send(content).catch(() => null);
      },
    };
    const roleMention = message.mentions.roles.first();
    if (roleMention) {
      await removeRoleFromTicket(fakeInteraction, roleMention.id);
      return;
    }
    const userMention = message.mentions.users.first();
    if (userMention) {
      await removeUserFromTicket(fakeInteraction, userMention.id);
      return;
    }
    if (/^\d+$/.test(args[0])) {
      const id = args[0];
      try {
        const user = await client.users.fetch(id);
        await removeUserFromTicket(fakeInteraction, user.id);
        return;
      } catch (error) {
        try {
          const role = await message.guild.roles.fetch(id);
          if (role) {
            await removeRoleFromTicket(fakeInteraction, role.id);
            return;
          }
        } catch (roleError) {
        }
      }
    }
    return message.reply(
      `${emojis.error} ${t("tickets.invalid_target_remove", lang, { prefix })}`
    ).catch(() => null);
  } catch (error) {
    console.error("Error in remove command:", error);
    try {
      await message.reply(`${emojis.error} ${t("tickets.remove_error", getBotLang(configProvider))}`).catch(() => null);
    } catch (e) {}
  }
}
module.exports = { execute };
