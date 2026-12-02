const express = require('express');
const configProvider = require('../../core/configProvider');
const { getCommonData } = require('../middlewares');
const AzkarConfig = require('../../../models/features/AzkarConfig');
const azkarScheduler = require('../../azkar/scheduler');
const logger = require('../../../utils/core/logger');
const { t } = require('../../../utils/core/i18n');

module.exports = (client, checkAdminMiddleware) => {
    const router = express.Router();

    router.get("/dashboard/azkar", checkAdminMiddleware, async (req, res) => {
        try {
            const commonData = await getCommonData(client);
            const guildId = configProvider.get("GUILD_ID");

            let azkarConfig = await AzkarConfig.findOne({ guildId });
            if (!azkarConfig) {
                azkarConfig = await AzkarConfig.create({ guildId });
            }

            const lang = res.locals.lang || 'ar';
            const intervalOptions = [
                { value: "30s", label: t("dash_routes.azkar_int_30s", lang) },
                { value: "1m", label: t("dash_routes.azkar_int_1m", lang) },
                { value: "2m", label: t("dash_routes.azkar_int_2m", lang) },
                { value: "5m", label: t("dash_routes.azkar_int_5m", lang) },
                { value: "10m", label: t("dash_routes.azkar_int_10m", lang) },
                { value: "15m", label: t("dash_routes.azkar_int_15m", lang) },
                { value: "30m", label: t("dash_routes.azkar_int_30m", lang) },
                { value: "60m", label: t("dash_routes.azkar_int_60m", lang) }
            ];

            const prayerMethods = [
                { value: 5, label: t("dash_routes.azkar_method_5", lang) },
                { value: 4, label: t("dash_routes.azkar_method_4", lang) },
                { value: 3, label: t("dash_routes.azkar_method_3", lang) },
                { value: 1, label: t("dash_routes.azkar_method_1", lang) },
                { value: 2, label: t("dash_routes.azkar_method_2", lang) }
            ];

            res.render("azkar", {
                user: req.user,
                active: 'azkar',
                azkarConfig,
                intervalOptions,
                prayerMethods,
                success: req.query.success === '1',
                testSuccess: req.query.testSuccess === '1',
                errorMsg: req.query.error || null,
                ...commonData
            });
        } catch (err) {
            logger.error("SERVER", "Error rendering Azkar dashboard page", err);
            res.status(500).send("Error loading Azkar settings page");
        }
    });

    router.post("/dashboard/azkar", checkAdminMiddleware, async (req, res) => {
        try {
            const guildId = configProvider.get("GUILD_ID");
            const body = req.body;

            const updateData = {
                azkarEnabled: body.azkarEnabled === "true" || body.azkarEnabled === "on" || body.azkarEnabled === "1",
                azkarChannelId: body.azkarChannelId ? body.azkarChannelId.trim() : null,
                azkarInterval: body.azkarInterval || "15m",

                prayerEnabled: body.prayerEnabled === "true" || body.prayerEnabled === "on" || body.prayerEnabled === "1",
                prayerChannelId: body.prayerChannelId ? body.prayerChannelId.trim() : null,
                prayerCity: body.prayerCity ? body.prayerCity.trim() : "Cairo",
                prayerCountry: body.prayerCountry ? body.prayerCountry.trim() : "Egypt",
                prayerMethod: parseInt(body.prayerMethod) || 5,

                quranEnabled: body.quranEnabled === "true" || body.quranEnabled === "on" || body.quranEnabled === "1",
                quranChannelId: body.quranChannelId ? body.quranChannelId.trim() : null,
                quranInterval: body.quranInterval || "30m",

                hadithEnabled: body.hadithEnabled === "true" || body.hadithEnabled === "on" || body.hadithEnabled === "1",
                hadithChannelId: body.hadithChannelId ? body.hadithChannelId.trim() : null,
                hadithInterval: body.hadithInterval || "60m",

                sabahMasaaEnabled: body.sabahMasaaEnabled === "true" || body.sabahMasaaEnabled === "on" || body.sabahMasaaEnabled === "1",
                sabahMasaaChannelId: body.sabahMasaaChannelId ? body.sabahMasaaChannelId.trim() : null,
                sabahMasaaInterval: body.sabahMasaaInterval || "60m",
            };

            await AzkarConfig.findOneAndUpdate(
                { guildId },
                { $set: updateData },
                { upsert: true, returnDocument: 'after' }
            );

            azkarScheduler.updateGuildConfig(guildId);

            res.redirect("/dashboard/azkar?success=1");
        } catch (err) {
            logger.error("SERVER", "Error saving Azkar settings", err);
            res.redirect("/dashboard/azkar?error=" + encodeURIComponent(err.message));
        }
    });

    router.post("/dashboard/azkar/test", checkAdminMiddleware, async (req, res) => {
        try {
            const { moduleType, channelId } = req.body;
            const guildId = configProvider.get("GUILD_ID");

            const lang = res.locals.lang || 'ar';
            if (!channelId) {
                return res.redirect("/dashboard/azkar?error=" + encodeURIComponent(t("dash_routes.azkar_pick_channel", lang)));
            }

            if (moduleType === 'azkar') {
                await azkarScheduler.sendAutoAzkar(guildId, channelId);
            } else if (moduleType === 'quran') {
                await azkarScheduler.sendQuranAyah(guildId, channelId);
            } else if (moduleType === 'hadith') {
                await azkarScheduler.sendHadith(guildId, channelId);
            } else if (moduleType === 'sabahMasaa') {
                await azkarScheduler.sendSabahMasaa(guildId, channelId);
            } else if (moduleType === 'prayer') {
                const config = await AzkarConfig.findOne({ guildId });
                const city = config?.prayerCity || "Cairo";
                const country = config?.prayerCountry || "Egypt";
                const method = config?.prayerMethod || 5;

                const azkarApi = require('../../../utils/features/azkarApi');
                const prayerData = await azkarApi.getPrayerTimes(city, country, method);
                const { EmbedBuilder } = require('discord.js');
                const botLang = configProvider.get('BOT_LANG') || 'ar';
                const serverName = botLang === 'en' ? (process.env.SERVER_NAME_EN || "Blood") : (process.env.SERVER_NAME_AR || "بلود");
                const hijriText = `${prayerData.hijri?.day || ''} ${botLang === 'en' ? (prayerData.hijri?.month?.en || '') : (prayerData.hijri?.month?.ar || '')} ${prayerData.hijri?.year || ''}`.trim();

                const embed = new EmbedBuilder()
                    .setColor('#f39c12')
                    .setTitle(t('dash_routes.azkar_prayer_title', botLang, { city, country }))
                    .setDescription(t('dash_routes.azkar_prayer_hijri', botLang, { hijri: hijriText }))
                    .addFields(
                        { name: t('dash_routes.azkar_fajr', botLang), value: `\`${prayerData.timings?.Fajr || '--:--'}\``, inline: true },
                        { name: t('dash_routes.azkar_dhuhr', botLang), value: `\`${prayerData.timings?.Dhuhr || '--:--'}\``, inline: true },
                        { name: t('dash_routes.azkar_asr', botLang), value: `\`${prayerData.timings?.Asr || '--:--'}\``, inline: true },
                        { name: t('dash_routes.azkar_maghrib', botLang), value: `\`${prayerData.timings?.Maghrib || '--:--'}\``, inline: true },
                        { name: t('dash_routes.azkar_isha', botLang), value: `\`${prayerData.timings?.Isha || '--:--'}\``, inline: true }
                    )
                    .setFooter({ text: t('dash_routes.azkar_prayer_footer', botLang, { serverName }), iconURL: client.user.displayAvatarURL() })
                    .setTimestamp();

                const ch = client.channels.cache.get(channelId) || await client.channels.fetch(channelId).catch(() => null);
                if (ch) await ch.send({ embeds: [embed] });
            }

            res.redirect("/dashboard/azkar?testSuccess=1");
        } catch (err) {
            logger.error("SERVER", "Error sending test broadcast", err);
            res.redirect("/dashboard/azkar?error=" + encodeURIComponent(err.message));
        }
    });

    return router;
};
