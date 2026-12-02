const { EmbedBuilder } = require("discord.js");
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
    name: "user",
    description: "عرض معلومات المستخدم مثل تاريخ الانضمام للسيرفر والدسكورد",
    aliases: ["u", "info", "userinfo"],
    execute: async (client, message, args) => {
        const lang = getBotLang(configProvider);
        try {
            let targetUser = message.author;
            if (args[0]) {
                try {
                    if (message.mentions.users.first()) {
                        targetUser = message.mentions.users.first();
                    } else if (/^\d+$/.test(args[0])) {
                        targetUser = await client.users.fetch(args[0]);
                    }
                } catch (error) {
                }
            }
            else if (message.reference) {
                try {
                    const repliedMsg = await message.channel.messages.fetch(message.reference.messageId);
                    targetUser = repliedMsg.author;
                } catch (e) { }
            }
            const member = await message.guild.members.fetch(targetUser.id).catch(() => null);
            const discordCreateTime = Math.floor(targetUser.createdTimestamp / 1000);
            const serverJoinTime = member ? Math.floor(member.joinedTimestamp / 1000) : null;
            const embed = new EmbedBuilder()
                .setColor("#2b2d31")
                .setThumbnail(targetUser.displayAvatarURL({ size: 4096, dynamic: true }))
                .setFooter({
                    text: targetUser.username,
                    iconURL: targetUser.displayAvatarURL(),
                });
            let description = `${t("general.user_dates_header", lang)}\n`;
            const serverJoinStr = serverJoinTime ? `<t:${serverJoinTime}:R>` : "`N/A`";
            const discordCreateStr = `<t:${discordCreateTime}:R>`;
            description += `**${discordCreateStr}      ${serverJoinStr}**`;
            embed.setDescription(description);
            message.reply({ embeds: [embed] });
        } catch (error) {
            console.error("Error in user command:", error);
            message.reply(`${emojis.error} ${t("general.user_error", lang)}`);
        }
    },
};
