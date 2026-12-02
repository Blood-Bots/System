const { t, getBotLang } = require('../../utils/core/i18n');
const _cpI18n = require('../../systems/core/configProvider');
const { 
    ModalBuilder, 
    TextInputBuilder, 
    TextInputStyle, 
    ActionRowBuilder, 
    StringSelectMenuBuilder,
    StringSelectMenuOptionBuilder,
    ButtonBuilder,
    ButtonStyle,
    EmbedBuilder,
    MessageFlags
} = require("discord.js");
const AutoReply = require('../../models/automation/AutoReply');
const emojis = require("../../data/emojis");

async function handleAutoReplyDashboard(interaction) {
    const { customId, guild, user, member } = interaction;

    if (customId === "autodash:add") {
        const modal = new ModalBuilder()
            .setCustomId("autodash:add_modal")
            .setTitle(t('handlers.ar_modal_add_t', getBotLang(_cpI18n)));

        const triggerInput = new TextInputBuilder()
            .setCustomId("trigger")
            .setLabel(t('handlers.ar_lbl_trigger', getBotLang(_cpI18n)))
            .setPlaceholder(t('handlers.ar_ph_trigger', getBotLang(_cpI18n)))
            .setStyle(TextInputStyle.Short)
            .setRequired(true);

        const responseInput = new TextInputBuilder()
            .setCustomId("response")
            .setLabel(t('handlers.ar_lbl_resp', getBotLang(_cpI18n)))
            .setPlaceholder(t('handlers.ar_ph_resp', getBotLang(_cpI18n)))
            .setStyle(TextInputStyle.Paragraph)
            .setRequired(true);

        modal.addComponents(
            new ActionRowBuilder().addComponents(triggerInput),
            new ActionRowBuilder().addComponents(responseInput)
        );

        await interaction.showModal(modal);
        return true;
    }

    if (customId === "autodash:list") {
        await interaction.deferUpdate();
        
        const replies = await AutoReply.find({ guildId: guild.id }).limit(25);
        
        if (replies.length === 0) {
            return interaction.followUp({
                content: t('handlers.ar_none', getBotLang(_cpI18n), { emoji: emojis.warning }),
                flags: MessageFlags.Ephemeral
            });
        }

        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId("autodash:select")
            .setPlaceholder(t('handlers.ar_select_ph', getBotLang(_cpI18n)))
            .addOptions(
                replies.map(r => 
                    new StringSelectMenuOptionBuilder()
                        .setLabel(r.trigger.length > 50 ? r.trigger.substring(0, 47) + "..." : r.trigger)
                        .setDescription(r.response.length > 100 ? r.response.substring(0, 97) + "..." : r.response)
                        .setValue(r._id.toString())
                )
            );

        const row = new ActionRowBuilder().addComponents(selectMenu);

        return interaction.followUp({
            content: t('handlers.ar_select_msg', getBotLang(_cpI18n)),
            components: [row],
            flags: MessageFlags.Ephemeral
        });
    }

    if (customId === "autodash:select") {
        await interaction.deferUpdate();
        const replyId = interaction.values[0];
        const reply = await AutoReply.findById(replyId);

        if (!reply) {
            return interaction.followUp({
                content: t('handlers.ar_not_in_db', getBotLang(_cpI18n), { emoji: emojis.error }),
                flags: MessageFlags.Ephemeral
            });
        }

        const embed = new EmbedBuilder()
            .setTitle(t('handlers.ar_ctrl_t', getBotLang(_cpI18n), { emoji: emojis.edit || '📝' }))
            .addFields(
                { name: t('handlers.ar_f_trigger', getBotLang(_cpI18n)), value: `\`${reply.trigger}\`` },
                { name: t('handlers.ar_f_resp', getBotLang(_cpI18n)), value: reply.response.length > 500 ? reply.response.substring(0, 497) + "..." : reply.response }
            )
            .setColor("#2f3136");

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`autodash:edit:${replyId}`)
                .setLabel(t('handlers.ar_btn_edit', getBotLang(_cpI18n)))
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId(`autodash:delete:${replyId}`)
                .setLabel(t('handlers.ar_btn_del', getBotLang(_cpI18n)))
                .setStyle(ButtonStyle.Danger)
        );

        return interaction.followUp({
            embeds: [embed],
            components: [row],
            flags: MessageFlags.Ephemeral
        });
    }

    if (customId.startsWith("autodash:edit:")) {
        const replyId = customId.split(":")[2];
        const reply = await AutoReply.findById(replyId);

        if (!reply) {
            return interaction.reply({
                content: t('handlers.ar_not_found', getBotLang(_cpI18n), { emoji: emojis.error }),
                flags: MessageFlags.Ephemeral
            });
        }

        const modal = new ModalBuilder()
            .setCustomId(`autodash:edit_modal:${replyId}`)
            .setTitle(t('handlers.ar_modal_edit_t', getBotLang(_cpI18n)));

        const triggerInput = new TextInputBuilder()
            .setCustomId("trigger")
            .setLabel(t('handlers.ar_lbl_trigger_short', getBotLang(_cpI18n)))
            .setValue(reply.trigger)
            .setStyle(TextInputStyle.Short)
            .setRequired(true);

        const responseInput = new TextInputBuilder()
            .setCustomId("response")
            .setLabel(t('handlers.ar_lbl_new_resp', getBotLang(_cpI18n)))
            .setValue(reply.response)
            .setStyle(TextInputStyle.Paragraph)
            .setRequired(true);

        modal.addComponents(
            new ActionRowBuilder().addComponents(triggerInput),
            new ActionRowBuilder().addComponents(responseInput)
        );

        await interaction.showModal(modal);
        return true;
    }

    if (customId.startsWith("autodash:delete:")) {
        const replyId = customId.split(":")[2];
        await AutoReply.findByIdAndDelete(replyId);

        return interaction.update({
            content: t('handlers.ar_deleted', getBotLang(_cpI18n), { emoji: emojis.success }),
            embeds: [],
            components: [],
            flags: MessageFlags.Ephemeral
        });
    }

    if (interaction.isModalSubmit()) {
        if (customId === "autodash:add_modal") {
            const trigger = interaction.fields.getTextInputValue("trigger");
            const response = interaction.fields.getTextInputValue("response");

            try {
                await AutoReply.create({
                    guildId: guild.id,
                    trigger,
                    response,
                    createdBy: user.id
                });

                return interaction.reply({
                    content: t('handlers.ar_added', getBotLang(_cpI18n), { emoji: emojis.success }),
                    flags: MessageFlags.Ephemeral
                });
            } catch (err) {
                if (err.code === 11000) {
                    return interaction.reply({
                        content: t('handlers.ar_dup', getBotLang(_cpI18n), { emoji: emojis.error }),
                        flags: MessageFlags.Ephemeral
                    });
                }
                throw err;
            }
        }

        if (customId.startsWith("autodash:edit_modal:")) {
            const replyId = customId.split(":")[2];
            const trigger = interaction.fields.getTextInputValue("trigger");
            const response = interaction.fields.getTextInputValue("response");

            await AutoReply.findByIdAndUpdate(replyId, { trigger, response });

            return interaction.reply({
                content: t('handlers.ar_updated', getBotLang(_cpI18n), { emoji: emojis.success }),
                flags: MessageFlags.Ephemeral
            });
        }
    }

    return false;
}

module.exports = { handleAutoReplyDashboard };
