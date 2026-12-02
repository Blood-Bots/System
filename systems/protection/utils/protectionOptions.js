const { GUILD_PROTECT_TYPES } = require("../guild/types");
const { STANDALONE_PROTECT_TYPES, GRANULAR_STANDALONE_MAP } = require("../constants");

const protectionOptions = [
    {
        label: "Full Protection",
        value: "full-protection"
    },
    {
        label: "Banning Members",
        value: "protection-banning"
    },
    {
        label: "Kicking Members",
        value: "protection-kicking"
    },
    {
        label: "Pruning Members",
        value: "protection-pruningMembers"
    },
    {
        label: "Changing Vanity URL",
        value: "protection-vanityUrl"
    },
    {
        label: "Adding Bots",
        value: "protection-addingBots"
    },
    {
        label: "Changing Server Name",
        value: "protection-guild-name"
    },
    {
        label: "Changing Server Icon",
        value: "protection-guild-icon"
    },
    {
        label: "Changing Server Banner",
        value: "protection-guild-banner"
    },
    {
        label: "Changing Invite Banner",
        value: "protection-guild-inviteBanner"
    },
    {
        label: "Changing Server Settings",
        value: "protection-guild-settings"
    },
    {
        label: "Creating Roles",
        value: "protection-roles-create"
    },
    {
        label: "Deleting Roles",
        value: "protection-roles-delete"
    },
    {
        label: "Renaming Roles",
        value: "protection-roles-rename"
    },
    {
        label: "Creating Channels",
        value: "protection-channles-create"
    },
    {
        label: "Deleting Channels",
        value: "protection-channles-delete"
    },
    {
        label: "Renaming Channels",
        value: "protection-channles-rename"
    },
    {
        label: "Creating Webhooks",
        value: "protection-webhooks-create"
    },
    {
        label: "Deleting Webhooks",
        value: "protection-webhooks-delete"
    },
    {
        label: "Deleting Emojis",
        value: "protection-emojis-delete"
    },
    {
        label: "Renaming Emojis",
        value: "protection-emojis-rename"
    },
    {
        label: "Creating Stickers",
        value: "protection-stickers-create"
    },
    {
        label: "Deleting Stickers",
        value: "protection-stickers-delete"
    },
    {
        label: "Anti-Phishing & Scam Links",
        value: "protection-anti-phishing"
    },
    {
        label: "Anti-Dangerous Permission Grant",
        value: "protection-dangerous-permissions"
    },
    {
        label: "Anti-Mass Mention",
        value: "protection-mass-mention"
    },
    {
        label: "Anti-Invite Deletion",
        value: "protection-invite-delete"
    },
    {
        label: "Anti-Ghost Ping",
        value: "protection-ghost-ping"
    },
    {
        label: "Anti-Event Creation",
        value: "protection-event-create"
    },
    {
        label: "Anti-Event Deletion",
        value: "protection-event-delete"
    },
    {
        label: "Anti-Event Update",
        value: "protection-event-update"
    }
];


const allProtectionValues = protectionOptions
    .map(option => option.value)
    .filter(value => value !== "full-protection");

function getSelectedProtections(value) {
    if (value === "full-protection") {
        return allProtectionValues;
    }

    const bundledKeys = GRANULAR_STANDALONE_MAP[value];
    if (bundledKeys) {
        return bundledKeys;
    }

    return [value];
}

module.exports = {
    protectionOptions,
    allProtectionValues,
    getSelectedProtections,
    GUILD_PROTECT_TYPES,
    STANDALONE_PROTECT_TYPES
};
