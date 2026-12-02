const {
    ContainerBuilder,
    TextDisplayBuilder,
    ActionRowBuilder,
    MediaGalleryBuilder,
    MediaGalleryItemBuilder,
    StringSelectMenuBuilder,
} = require("discord.js");
const fs = require("fs");
const path = require("path");
const emojis = require("../../data/emojis");
const configProvider = require("../../systems/core/configProvider");

const { getAsset } = require("../../utils/core/assetHelper");
const { t, getBotLang } = require("../../utils/core/i18n");

function buildGirlApplyPanel() {
    const lang = getBotLang(configProvider);
    const serverName = lang === "en" ? (configProvider.get("SERVER_NAME_EN") || "Server") : (configProvider.get("SERVER_NAME_AR") || "السيرفر");
    const asset = getAsset("adara-g");

    const welcome = new TextDisplayBuilder().setContent(
        `# ${emojis.supportGirls || "🎀"} ${t("ui.girls_title", lang)}`
    );

    const link = new TextDisplayBuilder().setContent(
        `-# ~~                                                                                                                                                                                                                ~~`
    );

    const description = new TextDisplayBuilder().setContent(
        `${emojis.pin || "📌"} ${t("ui.girls_desc", lang)}`
    );

    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId("girls_apply:select")
        .setPlaceholder(t("ui.girls_placeholder", lang))
        .addOptions([
            {
                label: t("ui.girls_apply_label", lang),
                value: "girls_apply",
                description: t("ui.girls_apply_desc", lang, { serverName }),
                emoji: emojis.supportGirls || "🎀",
            },
            {
                label: t("ui.girls_verify_label", lang),
                value: "girls_verify",
                description: t("ui.girls_verify_desc", lang),
                emoji: emojis.sparkles || "✨",
            },
        ]);

    const selectRow = new ActionRowBuilder().addComponents(selectMenu);

    const components = [];
    if (asset.exists) {
        const mediaItem = new MediaGalleryItemBuilder()
            .setURL(asset.attachmentUrl)
            .setDescription("GIRLS PANEL");
        const media = new MediaGalleryBuilder().addItems(mediaItem);
        components.push(media);
    }
    components.push(welcome, link, description, selectRow);

    return new ContainerBuilder({
        components,
    });
}

module.exports = { buildGirlApplyPanel };
