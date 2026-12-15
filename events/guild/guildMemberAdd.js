const path = require("path");
const Canvas = require("canvas");
const { AttachmentBuilder } = require("discord.js");
const Greet = require('../../models/features/Greet');
const Welcome = require('../../models/features/Welcome');
const configProvider = require('../../systems/core/configProvider');
const { updateAnalytics } = require('../../utils/features/analyticsHelper');
const { logMemberJoin } = require('../../utils/inviteTracker');
const FLUSH_SIZE = 15;
const FLUSH_DELAY = 3000;
const joinBuffers = new Map();
const imageCache = new Map();
async function getCachedImage(imagePath) {
    if (imageCache.has(imagePath)) return imageCache.get(imagePath);
    try {
        if (imagePath.includes("/uploads/welcome/welcome_")) {
            const filename = path.basename(imagePath);
            const guildId = filename.split("_")[1]; 
            if (guildId) {
                for (const key of imageCache.keys()) {
                    if (key.includes(`/uploads/welcome/welcome_${guildId}_`) && key !== imagePath) {
                        imageCache.delete(key);
                    }
                }
            }
        }
        const image = await Canvas.loadImage(imagePath);
        imageCache.set(imagePath, image);
        return image;
    } catch (err) {
        console.error(`[Welcome] Failed to load image: ${imagePath}`, err.message);
        return null;
    }
}
async function flushGuildBuffer(guildId, client) {
    const buffer = joinBuffers.get(guildId);
    if (!buffer || buffer.members.size === 0) {
        joinBuffers.delete(guildId);
        return;
    }
    const members = Array.from(buffer.members);
    clearTimeout(buffer.timer);
    joinBuffers.delete(guildId);
    try {
        const guild = await client.guilds.fetch(guildId).catch(() => null);
        if (!guild) return;
        const settings = await Greet.findOne({ guildId });
        if (!settings || !settings.channels || !settings.channels.length) return;
        const mentions = members.map((m) => `<@${m.id}>`).join(", ");
        let text = settings.message
            .replace(/%server%/g, guild.name)
            .replace(/%user%/g, mentions);
        const messageParts = [];
        if (text.length > 2000) {
            if (mentions.length > 1800) {
                const chunkedMentions = [];
                for (let i = 0; i < members.length; i += 10) {
                    chunkedMentions.push(members.slice(i, i + 10).map(m => `<@${m.id}>`).join(", "));
                }
                for (const chunk of chunkedMentions) {
                    messageParts.push(settings.message.replace(/%server%/g, guild.name).replace(/%user%/g, chunk));
                }
            } else {
                messageParts.push(text.substring(0, 2000));
            }
        } else {
            messageParts.push(text);
        }
        const validChannels = [];
        let changed = false;
        for (const channelId of settings.channels) {
            const channel = guild.channels.cache.get(channelId);
            if (channel) {
                validChannels.push(channelId);
                for (const part of messageParts) {
                    channel.send(part).then((msg) => {
                        setTimeout(() => msg.delete().catch(() => {}), (settings.deleteTime || 5) * 1000);
                    }).catch((err) => {
                        console.error(`[Greet] Failed to send message to channel ${channelId}:`, err.message);
                    });
                }
            } else {
                changed = true;
            }
        }
        if (changed) {
            settings.channels = validChannels;
            await settings.save().catch(() => {});
        }
    } catch (error) {
        console.error(`[Greet] Flush error for guild ${guildId}:`, error);
    }
}
module.exports = {
    name: "guildMemberAdd",
    async execute(member) {
        const { guild, client, user } = member;

        const { handleAntiRaidMemberJoin, isWelcomeDisabledForGuild } = require('../../systems/protection/antiraid/antiRaidEngine');
        await handleAntiRaidMemberJoin(member).catch(() => {});

        updateAnalytics(guild.id, { joins: 1 }).catch(() => {});
        await logMemberJoin(member).catch(() => {});
        try {
            const autoRoles = configProvider.getArray("AUTO_ROLE_IDS");
            if (autoRoles.length > 0) {
                const currentMember = guild.members.cache.get(member.id);
                if (currentMember) {
                    const me = guild.members.me || await guild.members.fetchMe().catch(() => null);
                    for (const roleId of autoRoles) {
                        if (!guild.members.cache.has(member.id)) break;

                        const role = guild.roles.cache.get(roleId) || await guild.roles.fetch(roleId).catch(() => null);
                        if (role && !role.managed) {
                            if (me && me.roles.highest.position > role.position) {
                                if (!currentMember.roles.cache.has(role.id)) {
                                    await currentMember.roles.add(role, "Auto role on join").catch((err) => {
                                        if (err.code === 10007 || err.message?.includes("Unknown Member")) {
                                            return;
                                        }
                                        console.error(`[AutoRole] Failed to add role ${role.name} (${role.id}) to ${member.user?.tag || member.id}:`, err.message);
                                    });
                                }
                            } else {
                                console.warn(`[AutoRole] Cannot assign role ${role.name || roleId}: Bot highest role position (${me?.roles?.highest?.position}) is not higher than role position (${role.position}).`);
                            }
                        }
                    }
                }
            }
        } catch (e) {
            if (e.code !== 10007 && !e.message?.includes("Unknown Member")) {
                console.error("[AutoRole] Error executing autorole on member join:", e);
            }
        }
        let welcomedWithImage = false;
        if (!user.bot && !isWelcomeDisabledForGuild(guild.id)) {
            try {
                const welcomeSettings = await Welcome.findOne({ guildId: guild.id });
                if (welcomeSettings && welcomeSettings.isEnabled && welcomeSettings.channelId) {
                    const channel = guild.channels.cache.get(welcomeSettings.channelId);
                    if (channel) {
                        const joinInfo = client.joinInviteData?.get(`${guild.id}:${member.id}`);
                        let inviterName = "Unknown", inviterTag = "Unknown", inviterMention = "Unknown";
                        if (joinInfo) {
                            if (joinInfo.type === "vanity") {
                                inviterName = "Vanity URL";
                                inviterTag = "Vanity";
                                inviterMention = "Server Vanity";
                            } else if (joinInfo.inviter) {
                                inviterName = joinInfo.inviter.username;
                                inviterTag = joinInfo.inviter.tag;
                                inviterMention = `<@${joinInfo.inviter.id}>`;
                            }
                        }
                        const freshGuild = await guild.fetch().catch(() => guild);
                        const currentCount = freshGuild.memberCount;
                        const welcomeText = (welcomeSettings.message || "Welcome to the server!")
                            .replace(/%user%/g, `<@${member.id}>`)
                            .replace(/%server%/g, guild.name)
                            .replace(/%count%/g, currentCount)
                            .replace(/%inviter%/g, inviterMention)
                            .replace(/%inviter_tag%/g, inviterTag)
                            .replace(/%inviter_name%/g, inviterName);
                        let attachment;
                        if (welcomeSettings.backgroundImage) {
                            const backgroundPath = /^https?:\/\//i.test(welcomeSettings.backgroundImage)
                                ? welcomeSettings.backgroundImage
                                : path.join(__dirname, "..", "..", "public", welcomeSettings.backgroundImage);
                            const background = await getCachedImage(backgroundPath);
                            if (background) {
                                const canvas = Canvas.createCanvas(background.width, background.height);
                                const ctx = canvas.getContext("2d");
                                ctx.drawImage(background, 0, 0, canvas.width, canvas.height);
                                const avatarURL = user.displayAvatarURL({ extension: "png", size: 1024 });
                                const avatar = await Canvas.loadImage(avatarURL).catch(() => null);
                                if (avatar) {
                                    const centerX = welcomeSettings.avatarX || canvas.width / 2;
                                    const centerY = welcomeSettings.avatarY || canvas.height / 2;
                                    const radius = (welcomeSettings.avatarSize || 150) / 2;
                                    ctx.save();
                                    ctx.beginPath();
                                    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2, true);
                                    ctx.closePath();
                                    ctx.clip();
                                    ctx.drawImage(avatar, centerX - radius, centerY - radius, radius * 2, radius * 2);
                                    ctx.restore();
                                }
                                const buffer = await new Promise((resolve, reject) => {
                                    canvas.toBuffer((err, buf) => {
                                        if (err) reject(err);
                                        else resolve(buf);
                                    }, 'image/png', { compressionLevel: 3 });
                                });
                                attachment = new AttachmentBuilder(buffer, { name: `welcome-${user.id}.png` });
                            }
                        }
                        await channel.send({ content: welcomeText, files: attachment ? [attachment] : [] }).catch(() => {});
                        welcomedWithImage = true;
                    }
                }
            } catch (err) {
                console.error("[Welcome] Image system error:", err);
            }
        }
        if (!user.bot) {
            const guildId = guild.id;
            if (!joinBuffers.has(guildId)) {
                joinBuffers.set(guildId, { members: new Set(), timer: null });
            }
            const buffer = joinBuffers.get(guildId);
            buffer.members.add(member);
            if (buffer.members.size >= FLUSH_SIZE) {
                if (buffer.timer) clearTimeout(buffer.timer);
                flushGuildBuffer(guildId, client).catch(() => {});
            } else {
                if (buffer.timer) clearTimeout(buffer.timer);
                buffer.timer = setTimeout(() => flushGuildBuffer(guildId, client), FLUSH_DELAY); 
            }
        }
    },
};
