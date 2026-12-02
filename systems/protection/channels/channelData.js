function editableChannelData(channel) {
    const data = {
        name: channel.name,
        permissionOverwrites: channel.permissionOverwrites.cache,
        topic: channel.topic,
        nsfw: channel.nsfw,
        bitrate: channel.bitrate,
        userLimit: channel.userLimit,
        rateLimitPerUser: channel.rateLimitPerUser,
        position: channel.rawPosition
    };

    return Object.fromEntries(
        Object.entries(data).filter(([, value]) => value !== undefined && value !== null)
    );
}

module.exports = { editableChannelData };
