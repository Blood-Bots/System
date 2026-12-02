const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
    data: new SlashCommandBuilder()
        .setName("user")
        .setDescription("View user account and server join dates | عرض معلومات العضو")
        .addUserOption((option) =>
            option
                .setName("user")
                .setDescription("العضو المراد عرض معلوماته")
                .setRequired(false)
        ),
    async slashExecute(interaction) {
        const lang = getBotLang(configProvider);
        try {
            const targetUser = interaction.options.getUser("user") || interaction.user;
            const member = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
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
            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            console.error("Error in user slash command:", error);
            await interaction.reply({
                content: `${emojis.error} ${t("general.user_error", lang)}`,
                ephemeral: true,
            });
        }
    },
};
