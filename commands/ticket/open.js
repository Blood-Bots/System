const {
  createTicket,
  reopenTicket,
  getTicketData,
} = require('../../systems/tickets/ticketSystem');
const emojis = require("../../data/emojis");
const configProvider = require('../../systems/core/configProvider');
const { t, getBotLang } = require("../../utils/core/i18n");
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    if (!message.guild) {
      return message.reply(`${emojis.error} ${t("tickets.guild_only", lang)}`).catch(() => null);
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
    const currentTicket = await getTicketData(message.channel);
    if (currentTicket) {
      if (currentTicket.closed) {
        await reopenTicket(fakeInteraction);
        return;
      } else {
        return message.reply(
          `${emojis.error} ${t("tickets.already_open", lang)}`
        ).catch(() => null);
      }
    }
    await createTicket(fakeInteraction);
  } catch (error) {
    console.error("Error in open command:", error);
    try {
      await message.reply(`${emojis.error} ${t("tickets.open_error", getBotLang(configProvider))}`).catch(() => null);
    } catch (e) {}
  }
}
module.exports = { execute };
