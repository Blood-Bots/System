const {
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
    name: "roles",
    description: "عرض جميع رولات السيرفر (بدون رولات البوتات)",
    aliases: ["الرتب", "رولات"],

    execute: async (client, message, args) => {
        const lang = getBotLang(configProvider);
        try {
            const allRoles = await message.guild.roles.fetch();
            const filteredRoles = allRoles
                .filter((r) => r.id !== message.guild.id && !r.managed)
                .sort((a, b) => b.position - a.position);

            if (filteredRoles.size === 0) {
                return message.reply(`${emojis.error} ${t("general.roles_none", lang)}`);
            }

            const rolesArray = Array.from(filteredRoles.values());
            const totalRoles = rolesArray.length;
            const MAX_PER_PAGE = 20;
            const pages = [];

            for (let i = 0; i < rolesArray.length; i += MAX_PER_PAGE) {
                pages.push(rolesArray.slice(i, i + MAX_PER_PAGE));
            }

            let pageIndex = 0;
            if (args[0]) {
                const parsed = parseInt(args[0]);
                if (!isNaN(parsed) && parsed > 0 && parsed <= pages.length) {
                    pageIndex = parsed - 1;
                }
            }

            const generateContent = (idx) => {
                const currentRoles = pages[idx];
                const header = `### ${emojis.roles || "📜"} ${t("general.roles_header", lang, { total: totalRoles })}\n` +
                               `${t("general.roles_page", lang, { current: idx + 1, total: pages.length })}\n\n`;

                const list = currentRoles
                    .map((r, i) => {
                        const count = i + 1 + idx * MAX_PER_PAGE;
                        return `\`${count}\` - ${r}`;
                    })
                    .join("\n");

                return `${header}${list}`;
            };

            const getComponents = (idx) => {
                const row = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId(`roles_prev_${idx}`)
                        .setLabel(t("general.roles_prev", lang))
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(idx === 0),
                    new ButtonBuilder()
                        .setCustomId(`roles_next_${idx}`)
                        .setLabel(t("general.roles_next", lang))
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(idx === pages.length - 1)
                );
                return [row];
            };

            const sendPage = async (idx, interaction = null) => {
                const content = generateContent(idx);
                const components = getComponents(idx);
                
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(content))
                    .addActionRowComponents(...components);

                const payload = {
                    components: [container],
                    flags: MessageFlags.IsComponentsV2,
                    allowedMentions: { parse: [] },
                };

                if (interaction) return payload;

                const reply = await message.reply(payload);

                if (pages.length > 1) {
                    attachV2Handler({
                        message: reply,
                        allowedCustomIds: pages.map((_, i) => [`roles_prev_${i}`, `roles_next_${i}`]).flat(),
                        onRoute: async (i) => {
                            if (i.user.id !== message.author.id) {
                                await i.reply({ content: t("general.roles_not_yours", lang), flags: MessageFlags.Ephemeral });
                                return null;
                            }

                            const currentIndex = parseInt(i.customId.split("_")[2]);
                            const newIndex = i.customId.includes("prev") ? currentIndex - 1 : currentIndex + 1;

                            return sendPage(newIndex, i);
                        },
                    });
                }
            };

            await sendPage(pageIndex);

        } catch (error) {
            message.reply(`${emojis.error} ${t("general.roles_error", lang)}`);
        }
    },
};
