const { t, getBotLang } = require('../../../utils/core/i18n');
const _cpI18n = require('../../../systems/core/configProvider');
const configProvider = require('../../../systems/core/configProvider');
const {
    MessageFlags,
    EmbedBuilder,
} = require("discord.js");
const emojis = require("../../../data/emojis");
const { createGirlsApplyTicket } = require('../../../systems/tickets/girlsApplySystem');

async function handleGirlsApplyModals(interaction) {
    const customId = interaction.customId;

    if (
        customId === "girls_apply:modal" ||
        customId === "girls_apply:modal_apply" ||
        customId === "girls_apply:modal_verify"
    ) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const isApply = customId === "girls_apply:modal_apply";
        const ticketType = isApply ? t('handlers.ga_type_apply', getBotLang(_cpI18n)) : t('handlers.ga_type_verify', getBotLang(_cpI18n));
        const typeKey = isApply ? "girls_apply" : "girls_verify";
        const embedTitle = isApply
            ? t('handlers.ga_embed_apply', getBotLang(_cpI18n), { emoji: emojis.supportGirls || '🎀' })
      : t('handlers.ga_embed_verify', getBotLang(_cpI18n), { emoji: emojis.sparkles || '✨' });

        const details = interaction.fields.getTextInputValue("details");
        let experience = null;
        let links = null;
        if (isApply) {
            try {
                experience = interaction.fields.getTextInputValue("experience");
            } catch (e) {}
            try {
                links = interaction.fields.getTextInputValue("links");
            } catch (e) {}
        }

        const embed = new EmbedBuilder()
            .setTitle(embedTitle)
            .setDescription(t('handlers.app_embed_desc', getBotLang(_cpI18n), { user: interaction.user }))
            .setColor("LuminousVividPink")
            .setThumbnail(interaction.user.displayAvatarURL({ dynamic: true }))
            .setImage("attachment://adara-g.png")
            .setTimestamp();

        embed.addFields({
            name: t('handlers.app_f_girl_info', getBotLang(_cpI18n), { emoji: emojis.user }),
            value: details,
            inline: false,
        });

        if (isApply && experience) {
            embed.addFields({
                name: t('handlers.ga_f_exp', getBotLang(_cpI18n), { emoji: emojis.clipboard || emojis.experience }),
                value: experience,
                inline: false,
            });
        }

        if (isApply && links) {
            embed.addFields({
                name: t('handlers.ga_f_link', getBotLang(_cpI18n), { emoji: emojis.link }),
                value: links,
                inline: false,
            });
        }

        try {
            const channel = await createGirlsApplyTicket({
                guild: interaction.guild,
                user: interaction.user,
                ticketType,
                typeKey,
                initialEmbeds: [embed],
            });

            if (channel === "DUPLICATE") {
                await interaction.editReply({
                    content: t('handlers.ga_already_open', getBotLang(_cpI18n), { emoji: emojis.error }),
                    flags: MessageFlags.Ephemeral,
                });
                return true;
            }

            await interaction.editReply({
                content: t('handlers.ga_sent_ok', getBotLang(_cpI18n), { emoji: emojis.success, channelId: channel.id }),
                flags: MessageFlags.Ephemeral,
            });
        } catch (error) {
            console.error("[GirlsApplyHandler] Error:", error);
            await interaction.editReply({
                content: t('handlers.app_create_err', getBotLang(_cpI18n), { emoji: emojis.error, err: error.message }),
            });
        }
        return true;
    }
    return false;
}

module.exports = { handleGirlsApplyModals };