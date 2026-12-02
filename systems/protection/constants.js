const { GUILD_PROTECT_TYPES } = require("./guild/types");

const INSTANT_PUNISH_TYPES = [
    ...GUILD_PROTECT_TYPES,
    "protection-vanityUrl",
    "protection-pruningMembers"
];

const BUNDLED_STANDALONE_TYPES = [
    "protection-roles",
    "protection-channles",
    "protection-webhooks",
    "protection-emojis",
    "protection-stickers"
];

const GRANULAR_STANDALONE_MAP = {
    "protection-roles": [
        "protection-roles-create",
        "protection-roles-delete",
        "protection-roles-rename",
        "protection-roles-update",
        "protection-roles-memberUpdate"
    ],
    "protection-channles": [
        "protection-channles-create",
        "protection-channles-delete",
        "protection-channles-rename",
        "protection-channles-update"
    ],
    "protection-categories": [
        "protection-categories-create",
        "protection-categories-delete",
        "protection-categories-rename",
        "protection-categories-update"
    ],
    "protection-webhooks": [
        "protection-webhooks-create",
        "protection-webhooks-delete"
    ],
    "protection-emojis": [
        "protection-emojis-delete",
        "protection-emojis-rename"
    ],
    "protection-stickers": [
        "protection-stickers-create",
        "protection-stickers-delete"
    ]
};


const STANDALONE_PROTECT_TYPES = Object.values(GRANULAR_STANDALONE_MAP).flat();

const STANDALONE_LEGACY_MAP = {
    "protection-roles": ["protection-guild-roles"],
    "protection-channles": ["protection-guild-channels"],
    "protection-webhooks": ["protection-guild-webhooks"],
    "protection-emojis": ["protection-guild-emojis"],
    "protection-stickers": ["protection-guild-stickers"]
};

function buildProtectionAliases() {
    const aliases = {};

    for (const [bundled, granularKeys] of Object.entries(GRANULAR_STANDALONE_MAP)) {
        const legacyKeys = STANDALONE_LEGACY_MAP[bundled] || [];
        const parentKeys = [bundled, ...legacyKeys];

        for (const granular of granularKeys) {
            aliases[granular] = parentKeys;
        }

        aliases[bundled] = legacyKeys;
        for (const legacy of legacyKeys) {
            aliases[legacy] = [bundled];
        }
    }

    return aliases;
}

const PROTECTION_ALIASES = buildProtectionAliases();

function getProtectionTypesToCheck(protectionType) {
    const aliases = PROTECTION_ALIASES[protectionType] || [];
    const granularChildren = GRANULAR_STANDALONE_MAP[protectionType] || [];
    return [protectionType, ...aliases, ...granularChildren];
}

function isInstantPunishType(protectionType) {
    return INSTANT_PUNISH_TYPES.includes(protectionType);
}

module.exports = {
    INSTANT_PUNISH_TYPES,
    BUNDLED_STANDALONE_TYPES,
    GRANULAR_STANDALONE_MAP,
    STANDALONE_PROTECT_TYPES,
    STANDALONE_LEGACY_MAP,
    PROTECTION_ALIASES,
    getProtectionTypesToCheck,
    isInstantPunishType
};

