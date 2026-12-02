const { 
    ActionRowBuilder, 
    ButtonBuilder, 
    ButtonStyle, 
    PermissionFlagsBits,
    EmbedBuilder,
    SlashCommandBuilder
} = require("discord.js");
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
    data: new SlashCommandBuilder()
        .setName("manage-auto")
        .setDescription("لوحة التحكم في الردود التلقائية / Auto-reply admin dashboard")
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .setDMPermission(false),
    async slashExecute(interaction) {
        const lang = getBotLang(configProvider);
        try {
            const embed = new EmbedBuilder()
                .setTitle(`${emojis.settings || "⚙️"} ${t("admin.ma_title", lang)}`)
                .setDescription(t("admin.ma_desc", lang))
                .setColor("#2f3136")
                .setThumbnail(interaction.client.user.displayAvatarURL());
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
            await interaction.reply({
                embeds: [embed],
                components: [row]
            });
        } catch (error) {
            console.error("Error in manage-auto slash command:", error);
            await interaction.reply({
                content: `${emojis.error} ${t("admin.ma_open_error", lang)}`,
                ephemeral: true
            });
        }
    },
};
