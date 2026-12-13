const express = require('express');
const fs = require('fs');
const path = require('path');
const configProvider = require('../../core/configProvider');
const AutoReply = require('../../../models/automation/AutoReply');
const AutoInteraction = require('../../../models/automation/AutoInteraction');
const { getCommonData } = require('../middlewares');
const { parseDiscordMarkdown } = require('../../../utils/features/markdownParser');
const multer = require('multer');
const { imageFileFilter, createMulterLimits } = require('../middleware/security');

const autoInteractionStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        const dir = path.join(__dirname, "..", "..", "..", "public", "uploads", "auto-interaction");
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
    },
    filename: (req, file, cb) => {
        const guildId = configProvider.get("GUILD_ID");
        cb(null, `interaction_${guildId}_${Date.now()}${path.extname(file.originalname)}`);
    }
});
const uploadAutoInteraction = multer({
    storage: autoInteractionStorage,
    limits: createMulterLimits({ maxFileSizeMB: 8, maxFiles: 1, maxFields: 30 }),
    fileFilter: imageFileFilter
});

module.exports = (client, checkAdminMiddleware) => {
    const router = express.Router();

    router.get("/dashboard/auto-replies", checkAdminMiddleware, async (req, res) => {
        const guildId = configProvider.get("GUILD_ID");
        const [replies, commonData] = await Promise.all([
            AutoReply.find({ guildId }).lean(),
            getCommonData(client)
        ]);
        res.render("auto-replies", { 
            user: req.user, 
            replies,
            parseDiscordMarkdown,
            ...commonData
        });
    });

    router.get("/dashboard/auto-replies/add", checkAdminMiddleware, async (req, res) => {
        const commonData = await getCommonData(client);
        res.render("auto-reply-form", { 
            user: req.user, 
            mode: "add", 
            reply: null,
            ...commonData
        });
    });

    router.post("/dashboard/auto-replies/add", checkAdminMiddleware, async (req, res) => {
        const guildId = configProvider.get("GUILD_ID");
        const { trigger, response, allowedRoles } = req.body;
        const rolesArray = allowedRoles ? allowedRoles.split(',').filter(r => r.trim()) : [];
        try {
            await AutoReply.create({
                guildId,
                trigger,
                response,
                allowedRoles: rolesArray,
                createdBy: req.user.id
            });
            res.redirect("/dashboard/auto-replies");
        } catch (err) {
            res.status(400).send("Trigger already exists or error occurred.");
        }
    });

    router.get("/dashboard/auto-replies/edit/:id", checkAdminMiddleware, async (req, res) => {
        const [reply, commonData] = await Promise.all([
            AutoReply.findById(req.params.id).lean(),
            getCommonData(client)
        ]);
        if (!reply) return res.status(404).send("Reply not found");
        res.render("auto-reply-form", { 
            user: req.user, 
            mode: "edit", 
            reply,
            ...commonData
        });
    });

    router.post("/dashboard/auto-replies/edit/:id", checkAdminMiddleware, async (req, res) => {
        const { trigger, response, allowedRoles } = req.body;
        const rolesArray = allowedRoles ? allowedRoles.split(',').filter(r => r.trim()) : [];
        await AutoReply.findByIdAndUpdate(req.params.id, { 
            trigger, 
            response, 
            allowedRoles: rolesArray 
        });
        res.redirect("/dashboard/auto-replies");
    });

    router.post("/dashboard/auto-replies/delete/:id", checkAdminMiddleware, async (req, res) => {
        await AutoReply.findByIdAndDelete(req.params.id);
        res.redirect("/dashboard/auto-replies");
    });

    router.get("/dashboard/auto-interaction", checkAdminMiddleware, async (req, res) => {
        try {
            const guildId = configProvider.get("GUILD_ID");
            const [interactions, commonData] = await Promise.all([
                AutoInteraction.find({ guildId }).lean(),
                getCommonData(client)
            ]);
            
            res.render("auto-interaction", {
                user: req.user,
                interactions,
                success: req.query.success === '1',
                ...commonData
            });
        } catch (err) {
            console.error("[AUTO-INTERACTION GET ERROR]", err);
            res.status(500).send("Internal Server Error");
        }
    });

    router.post("/dashboard/auto-interaction/save", checkAdminMiddleware, uploadAutoInteraction.single('image'), async (req, res) => {
        try {
            const guildId = configProvider.get("GUILD_ID");
            const { id, channelId, replyToBots, reactions, messageContent, isEnabled } = req.body;
            
            const actionData = {
                reactions: reactions ? reactions.split(',').filter(r => r.trim()) : [],
                message: messageContent || "",
            };

            if (req.file) {
                const { uploadToCloudinary } = require('../../../utils/core/cloudinaryUpload');
                const cloudUrl = await uploadToCloudinary(req.file.path, 'blood_system/auto_interaction').catch(() => null);
                actionData.image = cloudUrl || `/uploads/auto-interaction/${req.file.filename}`;
            } else if (id) {
                const existing = await AutoInteraction.findById(id);
                if (existing && existing.actions && existing.actions.image) {
                    actionData.image = existing.actions.image;
                }
            } else if (channelId) {
                const existing = await AutoInteraction.findOne({ guildId, channelId });
                if (existing && existing.actions && existing.actions.image) {
                    actionData.image = existing.actions.image;
                }
            }

            const updateData = {
                guildId,
                channelId,
                replyToBots: replyToBots === 'on',
                actions: actionData,
                isEnabled: isEnabled !== 'false',
                createdBy: req.user.id
            };

            if (id) {
                await AutoInteraction.findByIdAndUpdate(id, updateData);
            } else {
                await AutoInteraction.findOneAndUpdate({ guildId, channelId }, updateData, { upsert: true });
            }

            const autoInteractionSystem = require('../../automation/autoInteractionSystem');
            autoInteractionSystem.refreshCache(guildId);

            res.redirect("/dashboard/auto-interaction?success=1");
        } catch (err) {
            console.error("[AUTO-INTERACTION SAVE ERROR]", err);
            res.redirect("/dashboard/auto-interaction?error=1");
        }
    });

    router.post("/dashboard/auto-interaction/delete/:id", checkAdminMiddleware, async (req, res) => {
        try {
            const interaction = await AutoInteraction.findByIdAndDelete(req.params.id);
            if (interaction) {
                const autoInteractionSystem = require('../../automation/autoInteractionSystem');
                autoInteractionSystem.refreshCache(interaction.guildId);
            }
            res.redirect("/dashboard/auto-interaction");
        } catch (err) {
            res.redirect("/dashboard/auto-interaction?error=1");
        }
    });

    return router;
};
