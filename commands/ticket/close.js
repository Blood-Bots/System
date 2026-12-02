const emojis = require("../../data/emojis");
const configProvider = require('../../systems/core/configProvider');
const { t, getBotLang } = require("../../utils/core/i18n");
const {
  closeTicket,
  getTicketData,
  canManageTicket,
} = require('../../systems/tickets/ticketSystem');
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    if (!message.guild) {
      return message.reply(
        `${emojis.error} ${t("tickets.guild_only", lang)}`
      ).catch(() => null);
    }
    if (!message.member) {
      try {
        message.member = await message.guild.members.fetch(message.author.id);
      } catch (error) {
        console.error("Error fetching member:", error);
        return message.reply(
          `${emojis.error} ${t("tickets.member_fetch_error", lang)}`
        ).catch(() => null);
      }
    }
    const currentTicket = await getTicketData(message.channel);
    if (!currentTicket) {
      return message.reply(`${emojis.error} ${t("tickets.not_a_ticket", lang)}`).catch(() => null);
    }
    if (!canManageTicket(message.member, currentTicket)) {
      return message.reply(
        `${emojis.error} ${t("tickets.no_perm_close", lang)}`
      ).catch(() => null);
    }
    let hasReplied = false;
    const fakeInteraction = {
      channel: message.channel,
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
      deferReply: async () => {},
      reply: async (options) => {
        const content = typeof options === "string" ? options : options.content || "";
        if (hasReplied) {
          return await message.channel.send(content).catch(() => null);
        }
        hasReplied = true;
        return await message.reply(content).catch(async (err) => {
          if (err.code === 50035 || err.code === 10008) {
            return await message.channel.send(content).catch(() => null);
          }
          throw err;
        });
      },
      followUp: async (options) => {
        const content = typeof options === "string" ? options : options.content || "";
        return await message.channel.send(content).catch(() => null);
      },
    };
    await closeTicket(fakeInteraction);
  } catch (error) {
    console.error("Error in close command:", error);
    try {
      await message.reply(`${emojis.error} ${t("tickets.close_error", getBotLang(configProvider))}`).catch(() => null);
    } catch (e) {}
  }
}
module.exports = { execute };
