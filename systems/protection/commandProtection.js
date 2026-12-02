const { isProtectionEnabled, isWhitelisted, punishIfNeeded } = require("./guard");
const emojis = require('../../data/emojis');
const configProvider = require('../core/configProvider');
const { t, getBotLang } = require('../../utils/core/i18n');

async function isBlockedByProtection(guild, userId, protectionType, reason) {
    if (!guild) return false;
    if (!await isProtectionEnabled(guild.id, protectionType)) return false;
    if (userId === guild.ownerId) return false;
    if (await isWhitelisted(guild, userId, protectionType)) return false;
    await punishIfNeeded(guild, userId, protectionType, reason);
    return true;
}

async function blockProtectedPrefix(message, protectionType, reason) {
    if (!await isBlockedByProtection(message.guild, message.author.id, protectionType, reason)) return false;
    await message.reply({ content: `${emojis.error} ${t("protection.cmd_frozen", getBotLang(configProvider))}` }).catch(() => null);
    return true;
}

async function blockProtectedSlash(interaction, protectionType, reason) {
    if (!await isBlockedByProtection(interaction.guild, interaction.user.id, protectionType, reason)) return false;
    const msg = `${emojis.error} ${t("protection.cmd_frozen", getBotLang(configProvider))}`;
    if (interaction.replied || interaction.deferred) {
        await interaction.followUp({ content: msg, ephemeral: true }).catch(() => null);
    } else {
        await interaction.reply({ content: msg, ephemeral: true }).catch(() => null);
    }
    return true;
}

module.exports = { isBlockedByProtection, blockProtectedPrefix, blockProtectedSlash };
