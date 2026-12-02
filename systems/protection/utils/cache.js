const ProtectionEnable = require("../../../models/protection/ProtectionEnable");
const Whitelist = require("../../../models/protection/Whitelist");
const { GUILD_PROTECT_TYPES } = require("../guild/types");
const { getProtectionTypesToCheck } = require("../constants");

const LEGACY_GUILD_PROTECT_TYPE = "protection-guild";

const protectionStateCache = new Map();
const whitelistCache = new Map();

function protectionCacheKey(guildId, protectionType) {
    return `${guildId}:${protectionType}`;
}

function whitelistCacheKey(guildId, userId, protectionType) {
    return `${guildId}:${userId}:${protectionType}`;
}

function setProtectionStateCache(guildId, protectionType, enabled) {
    protectionStateCache.set(protectionCacheKey(guildId, protectionType), Boolean(enabled));
}

function clearWhitelistCache() {
    whitelistCache.clear();
}

function clearProtectionCache() {
    protectionStateCache.clear();
}

async function findProtectionState(guildId, protectionType) {
    const mainCacheKey = protectionCacheKey(guildId, protectionType);
    if (protectionStateCache.has(mainCacheKey)) {
        return protectionStateCache.get(mainCacheKey);
    }

    const typesToCheck = getProtectionTypesToCheck(protectionType);
    if (GUILD_PROTECT_TYPES.includes(protectionType)) {
        typesToCheck.push(LEGACY_GUILD_PROTECT_TYPE);
    }

    const allEnables = await ProtectionEnable.find({ guild_id: guildId });
    if (allEnables && allEnables.length > 0) {
        for (const item of allEnables) {
            setProtectionStateCache(guildId, item.protection_type, Boolean(item.enabled));
        }

        const specific = allEnables.find(e => e.protection_type === protectionType);
        if (specific !== undefined) {
            const isEnabled = Boolean(specific.enabled);
            setProtectionStateCache(guildId, protectionType, isEnabled);
            return isEnabled;
        }

        const fullProt = allEnables.find(e => e.protection_type === 'full-protection');
        if (fullProt && !fullProt.enabled) {
            setProtectionStateCache(guildId, protectionType, false);
            return false;
        }

        const { GRANULAR_STANDALONE_MAP } = require("../constants");
        for (const [parentKey, children] of Object.entries(GRANULAR_STANDALONE_MAP)) {
            if (children.includes(protectionType)) {
                const parentFound = allEnables.find(e => e.protection_type === parentKey);
                if (parentFound !== undefined) {
                    const isEnabled = Boolean(parentFound.enabled);
                    setProtectionStateCache(guildId, protectionType, isEnabled);
                    return isEnabled;
                }
            }
        }

        for (const type of typesToCheck) {
            const found = allEnables.find(e => e.protection_type === type);
            if (found !== undefined) {
                const isEnabled = Boolean(found.enabled);
                setProtectionStateCache(guildId, protectionType, isEnabled);
                return isEnabled;
            }
        }

        if (fullProt && fullProt.enabled) {
            setProtectionStateCache(guildId, protectionType, true);
            return true;
        }
    }

    setProtectionStateCache(guildId, protectionType, false);
    return false;
}


async function isProtectionEnabled(guildId, protectionType) {
    try {
        return await findProtectionState(guildId, protectionType);
    } catch (error) {
        console.error("Failed to check protection status:", error.message);
        return false;
    }
}

async function isWhitelisted(guild, userId, protectionType) {
    if (userId === guild.ownerId) {
        return true;
    }

    const cacheKey = whitelistCacheKey(guild.id, userId, protectionType);

    if (whitelistCache.has(cacheKey)) {
        return whitelistCache.get(cacheKey);
    }

    try {
        const member = guild.members.cache.get(userId) || await guild.members.fetch(userId).catch(() => null);
        const roleIds = member ? [...member.roles.cache.keys()] : [];

        const whitelistTypes = [...getProtectionTypesToCheck(protectionType), "all", "full-protection"];

        if (GUILD_PROTECT_TYPES.includes(protectionType)) {
            whitelistTypes.push(LEGACY_GUILD_PROTECT_TYPE);
        }

        const whitelistEntry = await Whitelist.findOne({
            guild_id: guild.id,
            protection_type: { $in: [...new Set(whitelistTypes)] },
            enabled: true,
            $or: [
                { entity_type: "user", entity_id: userId },
                { entity_type: "role", entity_id: { $in: roleIds } }
            ]
        });

        const whitelisted = !!whitelistEntry;
        whitelistCache.set(cacheKey, whitelisted);
        return whitelisted;
    } catch (error) {
        console.error("Failed to check whitelist:", error.message);
        return false;
    }
}

module.exports = {
    setProtectionStateCache,
    clearWhitelistCache,
    clearProtectionCache,
    isProtectionEnabled,
    isWhitelisted
};
