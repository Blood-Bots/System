const express = require('express');
const fs = require('fs');
const path = require('path');
const configProvider = require('../../core/configProvider');
const TempVoiceConfig = require('../../../models/guild/TempVoiceConfig');
const { getCommonData } = require('../middlewares');
const multer = require('multer');
const { imageFileFilter, createMulterLimits } = require('../middleware/security');

const tempVoiceStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        const dir = path.join(__dirname, "..", "..", "..", "public", "uploads", "temp-voice");
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
    },
    filename: (req, file, cb) => {
        const guildId = configProvider.get("GUILD_ID");
        cb(null, `tempvoice_${guildId}_${Date.now()}${path.extname(file.originalname)}`);
    }
});
const uploadTempVoice = multer({
    storage: tempVoiceStorage,
    limits: createMulterLimits({ maxFileSizeMB: 8, maxFiles: 1, maxFields: 30 }),
    fileFilter: imageFileFilter
});

module.exports = (client, checkAdminMiddleware) => {
    const router = express.Router();

    router.get("/dashboard/temp-voice", checkAdminMiddleware, async (req, res) => {
        const guildId = configProvider.get("GUILD_ID");
        let [config, commonData] = await Promise.all([
            TempVoiceConfig.findOne({ guildId }).lean(),
            getCommonData(client)
        ]);
        if (!config) config = await TempVoiceConfig.create({ guildId });
        
        res.render("temp-voice", { 
            user: req.user, 
            config, 
            client,
            ...commonData 
        });
    });

    router.post("/api/temp-voice/upload-image", checkAdminMiddleware, uploadTempVoice.single('image'), async (req, res) => {
        try {
            if (!req.file) return res.status(400).json({ error: "No file uploaded" });
            const { uploadToCloudinary } = require('../../../utils/core/cloudinaryUpload');
            const cloudUrl = await uploadToCloudinary(req.file.path, 'blood_system/temp_voice').catch(() => null);
            const imageUrl = cloudUrl || `/uploads/temp-voice/${req.file.filename}`;
            res.json({ success: true, imageUrl });
        } catch (err) {
            res.status(500).json({ error: "Upload failed" });
        }
    });

    router.post("/api/temp-voice/settings", checkAdminMiddleware, async (req, res) => {
        try {
            const guildId = configProvider.get("GUILD_ID");
            await TempVoiceConfig.findOneAndUpdate({ guildId }, { $set: req.body }, { upsert: true });
            res.json({ success: true });
        } catch (err) {
            res.status(500).json({ error: "Failed to save settings" });
        }
    });

    router.post("/api/temp-voice/send-panel", checkAdminMiddleware, async (req, res) => {
        try {
            const { channelId } = req.body;
            const guildId = configProvider.get("GUILD_ID");
            const config = await TempVoiceConfig.findOne({ guildId });
            if (!config || !channelId) return res.status(400).json({ error: "Missing data" });

            const channel = client.channels.cache.get(channelId);
            if (!channel) return res.status(404).json({ error: "Channel not found" });

            const { 
              ContainerBuilder, 
              MediaGalleryBuilder, 
              MediaGalleryItemBuilder, 
              TextDisplayBuilder, 
              AuthorBuilder,
              ActionRowBuilder, 
              ButtonBuilder, 
              ButtonStyle,
              MessageFlags 
            } = require("discord.js");

            const container = new ContainerBuilder();
            const files = [];

            if (config.panel.author && config.panel.author.iconURL) {
                let iconURL = config.panel.author.iconURL;
                if (iconURL.startsWith("/uploads/")) {
                    const fileName = "footer_icon_" + path.basename(iconURL);
                    const filePath = path.join(__dirname, "..", "..", "..", "public", iconURL.replace(/^\//, ''));
                    if (fs.existsSync(filePath)) {
                        files.push({ attachment: filePath, name: fileName });
                        iconURL = `attachment://${fileName}`;
                    }
                }
                container.setAuthor(new AuthorBuilder()
                    .setName(config.panel.author.name || "Temp Voice Control")
                    .setIconURL(iconURL)
                );
            }

            const mediaItems = [];
            if (config.panel.image) {
                let imgURL = config.panel.image;
                if (imgURL.startsWith("/uploads/")) {
                    const fileName = "main_image_" + path.basename(imgURL);
                    const filePath = path.join(__dirname, "..", "..", "..", "public", imgURL.replace(/^\//, ''));
                    if (fs.existsSync(filePath)) {
                        files.push({ attachment: filePath, name: fileName });
                        imgURL = `attachment://${fileName}`;
                    }
                }
                mediaItems.push(new MediaGalleryItemBuilder().setURL(imgURL).setDescription("Main Image"));
            }
            if (config.panel.thumbnail) {
                let thumbURL = config.panel.thumbnail;
                if (thumbURL.startsWith("/uploads/")) {
                    const fileName = "thumb_image_" + path.basename(thumbURL);
                    const filePath = path.join(__dirname, "..", "..", "..", "public", thumbURL.replace(/^\//, ''));
                    if (fs.existsSync(filePath)) {
                        files.push({ attachment: filePath, name: fileName });
                        thumbURL = `attachment://${fileName}`;
                    }
                }
                mediaItems.push(new MediaGalleryItemBuilder().setURL(thumbURL).setDescription("Thumbnail"));
            }

            if (mediaItems.length > 0) {
              const gallery = new MediaGalleryBuilder().addItems(mediaItems);
              container.addMediaGalleryComponents(gallery);
            }

            let mainContent = `## ${config.panel.title || "Voice Control Panel"}\n${config.panel.description || "Manage your temporary voice channel using the buttons below."}`;
            if (config.panel.footer) {
              mainContent += `\n\n> ${config.panel.footer}`;
            }

            container.addTextDisplayComponents(
              new TextDisplayBuilder().setContent(mainContent)
            );

            const rows = [];
            let currentRow = new ActionRowBuilder();
            const btnEmojis = { rename: "📝", limit: "👥", privacy: "🔒", lock: "🔐", unlock: "🔓", trust: "👤", untrust: "👤", invite: "📩", kick: "👞", block: "🚫", unblock: "✅", delete: "🗑️", text: "💬" };

            Object.entries(config.buttons).forEach(([key, btn]) => {
                if (!btn.enabled) return;
                const button = new ButtonBuilder()
                    .setCustomId(`tv:${key}`)
                    .setLabel(btn.showText ? btn.label : "")
                    .setEmoji(btnEmojis[key] || "🔘")
                    .setStyle(key === 'delete' ? ButtonStyle.Danger : ButtonStyle.Secondary);

                if (currentRow.components.length >= 5) { rows.push(currentRow); currentRow = new ActionRowBuilder(); }
                currentRow.addComponents(button);
            });
            if (currentRow.components.length > 0) rows.push(currentRow);

            rows.forEach(row => container.addActionRowComponents(row));

            await channel.send({ 
              flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
              components: [container],
              files: files
            });

            res.json({ success: true });
        } catch (err) {
            console.error("[SERVER] Send Panel Error:", err);
            res.status(500).json({ error: "Failed to send panel" });
        }
    });

    return router;
};
