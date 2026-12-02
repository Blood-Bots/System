const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const azkarApi = require("../../../utils/features/azkarApi");
const AzkarConfig = require("../../../models/features/AzkarConfig");
const emojis = require('../../../data/emojis');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');

module.exports = {
    data: new SlashCommandBuilder()
        .setName("azkar")
        .setDescription("عرض الأذكار أو مواقيت الصلاة أو آية قرآنية | Display Azkar & Islamic Info")
        .addStringOption((option) =>
            option
                .setName("type")
                .setDescription("اختر نوع الخدمة الإسلامية")
                .setRequired(false)
                .addChoices(
                    { name: "ذكر عشوائي", value: "random" },
                    { name: "أذكار الصباح", value: "morning" },
                    { name: "أذكار المساء", value: "evening" },
                    { name: "مواقيت الصلاة", value: "prayer" },
                    { name: "آية وتفسير", value: "quran" },
                    { name: "حديث نبوي", value: "hadith" }
                )
        ),
    async slashExecute(interaction) {
        const lang = getBotLang(configProvider);
        try {
            await interaction.deferReply();
            const type = interaction.options.getString("type") || "random";
            const guildId = interaction.guildId;

            if (type === "prayer") {
                const config = await AzkarConfig.findOne({ guildId });
                const city = config?.prayerCity || "Cairo";
                const country = config?.prayerCountry || "Egypt";
                const method = config?.prayerMethod || 5;

                const prayerData = await azkarApi.getPrayerTimes(city, country, method);
                const embed = new EmbedBuilder()
                    .setColor('#f39c12')
                    .setTitle(t("general.azkar_prayer_title", lang, { city, country }))
                    .setDescription(t("general.azkar_hijri", lang, { day: prayerData.hijri?.day || '', month: (lang === 'en' ? prayerData.hijri?.month?.en : prayerData.hijri?.month?.ar) || '', year: prayerData.hijri?.year || '' }))
                    .addFields(
                        { name: t("general.azkar_fajr", lang), value: `\`${prayerData.timings?.Fajr || '--:--'}\``, inline: true },
                        { name: t("general.azkar_dhuhr", lang), value: `\`${prayerData.timings?.Dhuhr || '--:--'}\``, inline: true },
                        { name: t("general.azkar_asr", lang), value: `\`${prayerData.timings?.Asr || '--:--'}\``, inline: true },
                        { name: t("general.azkar_maghrib", lang), value: `\`${prayerData.timings?.Maghrib || '--:--'}\``, inline: true },
                        { name: t("general.azkar_isha", lang), value: `\`${prayerData.timings?.Isha || '--:--'}\``, inline: true }
                    )
                    .setFooter({ text: interaction.guild.name, iconURL: interaction.guild.iconURL() })
                    .setTimestamp();

                return await interaction.editReply({ embeds: [embed] });
            }

            if (type === "quran") {
                const ayah = await azkarApi.getRandomQuranAyah();
                const embed = new EmbedBuilder()
                    .setColor('#3498db')
                    .setTitle(t("general.azkar_quran_title", lang))
                    .setDescription(`\`\`\`text\n${ayah.text}\n\`\`\``)
                    .addFields(
                        { name: `${emojis.pin} ${t("general.azkar_surah_field", lang)}`, value: t("general.azkar_surah_val", lang, { surah: ayah.surah || 'Quran', ayah: ayah.ayahNumber || 1 }), inline: true },
                        { name: t("general.azkar_tafseer_field", lang), value: ayah.tafseer || ayah.translation || t("general.azkar_tafseer_default", lang), inline: false }
                    )
                    .setFooter({ text: interaction.guild.name, iconURL: interaction.guild.iconURL() })
                    .setTimestamp();

                return await interaction.editReply({ embeds: [embed] });
            }

            if (type === "hadith") {
                const hadith = await azkarApi.getRandomHadith();
                const embed = new EmbedBuilder()
                    .setColor('#9b59b6')
                    .setTitle(t("general.azkar_hadith_title", lang))
                    .setDescription(`\`\`\`text\n${t("general.azkar_hadith_prefix", lang)}\n"${hadith.text}"\n\`\`\``)
                    .addFields(
                        { name: `${emojis.user} ${t("general.azkar_narrator", lang)}`, value: hadith.narrator || t("general.azkar_narrator_default", lang), inline: true },
                        { name: t("general.azkar_source", lang), value: hadith.source || t("general.azkar_source_default", lang), inline: true }
                    )
                    .setFooter({ text: interaction.guild.name, iconURL: interaction.guild.iconURL() })
                    .setTimestamp();

                return await interaction.editReply({ embeds: [embed] });
            }

            let zikr;
            let title;
            if (type === "morning") {
                zikr = await azkarApi.getMorningOrEveningAzkar("morning");
                title = t("general.azkar_morning", lang);
            } else if (type === "evening") {
                zikr = await azkarApi.getMorningOrEveningAzkar("evening");
                title = t("general.azkar_evening", lang);
            } else {
                zikr = await azkarApi.getRandomAzkar();
                title = `📿 ${zikr.category || t("general.azkar_daily_default", lang)}`;
            }

            const embed = new EmbedBuilder()
                .setColor('#2ecc71')
                .setTitle(title)
                .setDescription(`\`\`\`text\n${zikr.text}\n\`\`\``)
                .addFields(
                    { name: t("general.azkar_reward_field", lang), value: zikr.reward || t("general.azkar_reward_default", lang), inline: true },
                    { name: t("general.azkar_repeat_field", lang), value: t("general.azkar_repeat_val", lang, { count: zikr.count || 1 }), inline: true }
                )
                .setFooter({ text: interaction.guild.name, iconURL: interaction.guild.iconURL() })
                .setTimestamp();

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('azkar_counter_btn')
                    .setLabel(t("general.azkar_counter_btn", lang))
                    .setStyle(ButtonStyle.Success)
                    .setEmoji('📿')
            );

            await interaction.editReply({ embeds: [embed], components: [row] });
        } catch (error) {
            console.error("Error in azkar slash command:", error);
            if (interaction.deferred || interaction.replied) {
                await interaction.editReply({ content: `${emojis.error} ${t("general.azkar_error", lang)}` }).catch(() => null);
            }
        }
    },
};
