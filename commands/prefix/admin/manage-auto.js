const { 
    ActionRowBuilder, 
    ButtonBuilder, 
    ButtonStyle, 
    PermissionFlagsBits,
    EmbedBuilder
} = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require("../../../utils/features/roleAccess");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
    name: "manage-auto",
    aliases: ["ma", "auto-dash"],
    description: "لوحة التحكم في الردود التلقائية",
    execute: async (client, message, args) => {
        const lang = getBotLang(configProvider);
        try {
            if (!hasCommandAccess(message.member, "manage-auto")) {
                return;
            }
            const embed = new EmbedBuilder()
                .setTitle(`${emojis.settings || "⚙️"} ${t("admin.ma_title", lang)}`)
                .setDescription(t("admin.ma_desc", lang))
                .setColor("#2f3136")
                .setThumbnail(client.user.displayAvatarURL());
            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId("autodash:add")
                    .setLabel(t("admin.ma_add_btn", lang))
                    .setEmoji(emojis.plus || `${emojis.ticketAdd}`)
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setCustomId("autodash:list")
                    .setLabel(t("admin.ma_list_btn", lang))
                    .setEmoji(emojis.list || "📜")
                    .setStyle(ButtonStyle.Primary)
            );
            await message.reply({
                embeds: [embed],
                components: [row]
            });
        } catch (error) {
            console.error("Error in manage-auto command:", error);
            message.reply(`${emojis.error} ${t("admin.ma_open_error", lang)}`);
        }
    },
};
