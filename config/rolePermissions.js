const configProvider = require('../systems/core/configProvider');

module.exports = {
    get COMMAND_ROLE_IDS() { return configProvider.get("COMMAND_ROLE_IDS") || {}; },
    get GLOBAL_BYPASS_ROLE_IDS() { return configProvider.getArray("GLOBAL_BYPASS_ROLE_IDS"); },
    get AUTO_ROLE_IDS() { return configProvider.getArray("AUTO_ROLE_IDS"); },
    get TEXT_MUTED_ROLE_ID() { return configProvider.getArray("TEXT_MUTED_ROLE_ID"); },
    get PRISON_ROLE_ID() { return configProvider.getArray("PRISON_ROLE_ID"); },
    get BLACKLISTED_CHANNELS() { return configProvider.getArray("BLACKLISTED_CHANNELS"); },
};
