const {
    SlashCommandBuilder,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
} = require("discord.js");
const emojis = require("../../../data/emojis");
const { attachV2Handler } = require("../../../handlers/v2Handler");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
    data: new SlashCommandBuilder()
        .setName("roles")
        .setDescription("عرض جميع رولات السيرفر (بدون رولات البوتات) / Show all server roles"),
    async slashExecute(interaction) {
        const lang = getBotLang(configProvider);
        try {
            const allRoles = await interaction.guild.roles.fetch();
            const filteredRoles = allRoles
                .filter((r) => r.id !== interaction.guild.id && !r.managed)
                .sort((a, b) => b.position - a.position);
            if (filteredRoles.size === 0) {
                return interaction.reply({
                    content: `${emojis.error} ${t("general.roles_none", lang)}`,
                    ephemeral: true
                });
            }
            const rolesArray = Array.from(filteredRoles.values());
            const totalRoles = rolesArray.length;
            const MAX_PER_PAGE = 20;
            const pages = [];
            for (let i = 0; i < rolesArray.length; i += MAX_PER_PAGE) {
                pages.push(rolesArray.slice(i, i + MAX_PER_PAGE));
            }
            const generateContent = (pageIndex) => {
                const currentRoles = pages[pageIndex];
                const roleList = currentRoles
                    .map(
                        (r, i) =>
                            `**${i + 1 + pageIndex * MAX_PER_PAGE}.** ${r} (\`${r.id}\`)`
                    )
                    .join("\n");
                return `# ${emojis.roles || "📜"} ${t("general.roles_list_title", lang, { total: totalRoles })}\n\n${roleList}\n\n${t("general.roles_page_of", lang, { current: pageIndex + 1, total: pages.length })}`;
            };
            const getComponents = (pageIndex) => {
                const row = new ActionRowBuilder();
                row.addComponents(
                    new ButtonBuilder()
                        .setCustomId(`roles_prev_${pageIndex}`)
                        .setEmoji("⬅️")
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(pageIndex === 0),
                    new ButtonBuilder()
                        .setCustomId(`roles_next_${pageIndex}`)
                        .setEmoji("➡️")
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(pageIndex === pages.length - 1)
                );
                return [row];
            };
            const sendPage = async (pageIndex, clickInteraction = null) => {
                const content = generateContent(pageIndex);
                const components = getComponents(pageIndex);
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(content))
                    .addActionRowComponents(...components);
                if (clickInteraction) {
                    return {
                        components: [container],
                        allowedMentions: { parse: [] },
                    };
                } else {
                    const response = await interaction.reply({
                        components: [container],
                        flags: MessageFlags.IsComponentsV2,
                        allowedMentions: { parse: [] },
                    });
                    if (pages.length > 1) {
                        attachV2Handler({
                            message: response,
                            allowedCustomIds: pages.map((_, i) => [`roles_prev_${i}`, `roles_next_${i}`]).flat(),
                            onRoute: async (i) => {
                                if (i.user.id !== interaction.user.id) {
                                    await i.reply({ content: t("general.roles_not_yours", lang), flags: MessageFlags.Ephemeral });
                                    return null;
                                }
                                const [, , currentIndexStr] = i.customId.split("_");
                                const currentIndex = parseInt(currentIndexStr);
                                let newIndex = currentIndex;
                                if (i.customId.startsWith("roles_prev")) newIndex--;
                                if (i.customId.startsWith("roles_next")) newIndex++;
                                return sendPage(newIndex, i);
                            },
                        });
                    }
                }
            };
            await sendPage(0);
        } catch (error) {
            console.error("Error in roles slash command:", error);
            if (interaction.deferred || interaction.replied) {
                await interaction.editReply(`${emojis.error} ${t("general.roles_error", lang)}`);
            } else {
                await interaction.reply({ content: `${emojis.error} ${t("general.roles_error", lang)}`, ephemeral: true });
            }
        }
    },
};
