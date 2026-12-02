const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const AzkarConfig = require('../../models/features/AzkarConfig');
const azkarApi = require('../../utils/features/azkarApi');
const logger = require('../../utils/core/logger');
const emojis = require('../../data/emojis');
const configProvider = require('../core/configProvider');
const { t, getBotLang } = require('../../utils/core/i18n');

const INTERVAL_MS = {
  "30s": 30 * 1000,
  "1m": 60 * 1000,
  "2m": 2 * 60 * 1000,
  "5m": 5 * 60 * 1000,
  "10m": 10 * 60 * 1000,
  "15m": 15 * 60 * 1000,
  "30m": 30 * 60 * 1000,
  "60m": 60 * 60 * 1000,
};

class AzkarSchedulerSystem {
  constructor() {
    this.client = null;
    this.timers = new Map();
    this.sentPrayerToday = new Set();
  }

  init(client) {
    this.client = client;
    logger.info("AZKAR", "Initializing Azkar & Islamic Scheduler System...");
    this.reloadAllGuilds();
    
    setInterval(() => this.reloadAllGuilds(), 10 * 60 * 1000);
  }

  async reloadAllGuilds() {
    if (!this.client) return;
    try {
      const configs = await AzkarConfig.find({});
      for (const config of configs) {
        this.startGuildModules(config);
      }
    } catch (err) {
      logger.error("AZKAR", "Error loading Azkar configs", err);
    }
  }

  async updateGuildConfig(guildId) {
    try {
      const config = await AzkarConfig.findOne({ guildId });
      if (config) {
        this.clearGuildTimers(guildId);
        this.startGuildModules(config);
      } else {
        this.clearGuildTimers(guildId);
      }
    } catch (err) {
      logger.error("AZKAR", `Error updating guild timers for ${guildId}`, err);
    }
  }

  clearGuildTimers(guildId) {
    const modules = ['azkar', 'prayer', 'quran', 'hadith', 'sabahMasaa'];
    for (const mod of modules) {
      const key = `${guildId}_${mod}`;
      if (this.timers.has(key)) {
        clearInterval(this.timers.get(key));
        this.timers.delete(key);
      }
    }
  }

  startGuildModules(config) {
    const { guildId } = config;
    this.clearGuildTimers(guildId);

    if (config.azkarEnabled && config.azkarChannelId) {
      const ms = INTERVAL_MS[config.azkarInterval] || INTERVAL_MS["15m"];
      const key = `${guildId}_azkar`;
      const timer = setInterval(() => this.sendAutoAzkar(guildId, config.azkarChannelId), ms);
      this.timers.set(key, timer);
    }

    if (config.prayerEnabled && config.prayerChannelId) {
      const ms = INTERVAL_MS[config.prayerInterval] || INTERVAL_MS["1m"];
      const key = `${guildId}_prayer`;
      const timer = setInterval(() => this.checkAndSendPrayerTimes(config), ms);
      this.timers.set(key, timer);
    }

    if (config.quranEnabled && config.quranChannelId) {
      const ms = INTERVAL_MS[config.quranInterval] || INTERVAL_MS["30m"];
      const key = `${guildId}_quran`;
      const timer = setInterval(() => this.sendQuranAyah(guildId, config.quranChannelId), ms);
      this.timers.set(key, timer);
    }

    if (config.hadithEnabled && config.hadithChannelId) {
      const ms = INTERVAL_MS[config.hadithInterval] || INTERVAL_MS["60m"];
      const key = `${guildId}_hadith`;
      const timer = setInterval(() => this.sendHadith(guildId, config.hadithChannelId), ms);
      this.timers.set(key, timer);
    }

    if (config.sabahMasaaEnabled && config.sabahMasaaChannelId) {
      const ms = INTERVAL_MS[config.sabahMasaaInterval] || INTERVAL_MS["60m"];
      const key = `${guildId}_sabahMasaa`;
      const timer = setInterval(() => this.sendSabahMasaa(guildId, config.sabahMasaaChannelId), ms);
      this.timers.set(key, timer);
    }
  }

  async sendAutoAzkar(guildId, channelId) {
    try {
      const channel = await this.getChannel(channelId);
      if (!channel) return;

      const lang = getBotLang(configProvider);
      const serverName = configProvider.get("SERVER_NAME_EN") || "Blood";
      const zikr = await azkarApi.getRandomAzkar();
      const embed = new EmbedBuilder()
        .setColor('#2ecc71')
        .setTitle(`📿 ${zikr.category || t("general.azkar_daily_default", lang)}`)
        .setDescription(`\`\`\`text\n${zikr.text}\n\`\`\``)
        .addFields(
          { name: t("general.azkar_reward_field", lang), value: zikr.reward || t("general.azkar_reward_default", lang), inline: true },
          { name: t("general.azkar_repeat_field", lang), value: t("general.azkar_repeat_val", lang, { count: zikr.count || 1 }), inline: true }
        )
        .setFooter({ text: t("general.azkar_sched_footer", lang, { serverName }), iconURL: this.client.user.displayAvatarURL() })
        .setTimestamp();

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('azkar_counter_btn')
          .setLabel(t("general.azkar_counter_btn", lang))
          .setStyle(ButtonStyle.Success)
          .setEmoji('📿')
      );

      await channel.send({ embeds: [embed], components: [row] });
    } catch (err) {
      logger.error("AZKAR", `Error sending auto azkar to channel ${channelId}`, err.message);
    }
  }

  async checkAndSendPrayerTimes(config) {
    try {
      const { guildId, prayerChannelId, prayerCity, prayerCountry, prayerMethod } = config;
      const channel = await this.getChannel(prayerChannelId);
      if (!channel) return;

      const prayerData = await azkarApi.getPrayerTimes(prayerCity, prayerCountry, prayerMethod);
      if (!prayerData || !prayerData.timings) return;

      const lang = getBotLang(configProvider);
      const serverName = configProvider.get("SERVER_NAME_EN") || "Blood";
      const now = new Date();
      const currentHM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const todayStr = now.toISOString().split('T')[0];

      const PRAYER_KEYS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];

      for (const [prayerKey, timeStr] of Object.entries(prayerData.timings)) {
        if (!PRAYER_KEYS.includes(prayerKey)) continue;

        const cleanTime = timeStr.split(' ')[0];
        if (cleanTime === currentHM) {
          const uniqueKey = `${guildId}_${todayStr}_${prayerKey}`;
          if (this.sentPrayerToday.has(uniqueKey)) continue;

          this.sentPrayerToday.add(uniqueKey);

          const prayerName = t(`general.azkar_prayer_${prayerKey}`, lang);
          const hijriMonth = lang === "en" ? (prayerData.hijri?.month?.en || prayerData.hijri?.month?.ar || '') : (prayerData.hijri?.month?.ar || '');
          const embed = new EmbedBuilder()
            .setColor('#f39c12')
            .setTitle(t("general.azkar_sched_prayer_title", lang, { prayer: prayerName }))
            .setDescription(t("general.azkar_sched_prayer_desc", lang, { city: prayerCity }))
            .addFields(
              { name: t("general.azkar_sched_city", lang), value: `${prayerCity}, ${prayerCountry}`, inline: true },
              { name: `${emojis.age} ${t("general.azkar_sched_hijri", lang)}`, value: `${prayerData.hijri?.day || ''} ${hijriMonth} ${prayerData.hijri?.year || ''}`, inline: true }
            )
            .setFooter({ text: t("general.azkar_sched_prayer_footer", lang, { serverName }), iconURL: this.client.user.displayAvatarURL() })
            .setTimestamp();

          await channel.send({ content: t("general.azkar_sched_prayer_ping", lang), embeds: [embed] });
        }
      }
    } catch (err) {
      logger.error("AZKAR", "Error checking prayer times", err.message);
    }
  }

  async sendQuranAyah(guildId, channelId) {
    try {
      const channel = await this.getChannel(channelId);
      if (!channel) return;

      const lang = getBotLang(configProvider);
      const serverName = configProvider.get("SERVER_NAME_EN") || "Blood";
      const ayah = await azkarApi.getRandomQuranAyah();
      const embed = new EmbedBuilder()
        .setColor('#3498db')
        .setTitle(t("general.azkar_quran_title", lang))
        .setDescription(`\`\`\`text\n${ayah.text}\n\`\`\``)
        .addFields(
          { name: `${emojis.pin} ${t("general.azkar_surah_field", lang)}`, value: t("general.azkar_surah_val", lang, { surah: ayah.surah || 'Quran', ayah: ayah.ayahNumber || 1 }), inline: true },
          { name: t("general.azkar_tafseer_field", lang), value: ayah.tafseer || ayah.translation || t("general.azkar_tafseer_default", lang), inline: false }
        )
        .setFooter({ text: t("general.azkar_sched_ayah_footer", lang, { serverName }), iconURL: this.client.user.displayAvatarURL() })
        .setTimestamp();

      await channel.send({ embeds: [embed] });
    } catch (err) {
      logger.error("AZKAR", `Error sending Quran Ayah to channel ${channelId}`, err.message);
    }
  }

  async sendHadith(guildId, channelId) {
    try {
      const channel = await this.getChannel(channelId);
      if (!channel) return;

      const lang = getBotLang(configProvider);
      const serverName = configProvider.get("SERVER_NAME_EN") || "Blood";
      const hadith = await azkarApi.getRandomHadith();
      const embed = new EmbedBuilder()
        .setColor('#9b59b6')
        .setTitle(t("general.azkar_hadith_title", lang))
        .setDescription(`\`\`\`text\n${t("general.azkar_hadith_prefix", lang)}\n"${hadith.text}"\n\`\`\``)
        .addFields(
          { name: `${emojis.user} ${t("general.azkar_narrator", lang)}`, value: hadith.narrator || t("general.azkar_narrator_default", lang), inline: true },
          { name: t("general.azkar_source", lang), value: hadith.source || t("general.azkar_source_default", lang), inline: true }
        )
        .setFooter({ text: t("general.azkar_sched_hadith_footer", lang, { serverName }), iconURL: this.client.user.displayAvatarURL() })
        .setTimestamp();

      await channel.send({ embeds: [embed] });
    } catch (err) {
      logger.error("AZKAR", `Error sending Hadith to channel ${channelId}`, err.message);
    }
  }

  async sendSabahMasaa(guildId, channelId) {
    try {
      const channel = await this.getChannel(channelId);
      if (!channel) return;

      const lang = getBotLang(configProvider);
      const serverName = configProvider.get("SERVER_NAME_EN") || "Blood";
      const hour = new Date().getHours();
      const type = (hour >= 4 && hour < 15) ? 'morning' : 'evening';
      const title = type === 'morning' ? t("general.azkar_morning", lang) : t("general.azkar_evening", lang);

      const zikr = await azkarApi.getMorningOrEveningAzkar(type);
      const embed = new EmbedBuilder()
        .setColor(type === 'morning' ? '#e67e22' : '#2980b9')
        .setTitle(title)
        .setDescription(`\`\`\`text\n${zikr.text}\n\`\`\``)
        .addFields(
          { name: t("general.azkar_reward_field", lang), value: zikr.reward || t("general.azkar_reward_default", lang), inline: true },
          { name: t("general.azkar_repeat_field", lang), value: t("general.azkar_repeat_val", lang, { count: zikr.count || 1 }), inline: true }
        )
        .setFooter({ text: t("general.azkar_sched_sabah_footer", lang, { serverName }), iconURL: this.client.user.displayAvatarURL() })
        .setTimestamp();

      await channel.send({ embeds: [embed] });
    } catch (err) {
      logger.error("AZKAR", `Error sending Sabah/Masaa Azkar to channel ${channelId}`, err.message);
    }
  }

  async getChannel(channelId) {
    if (!channelId || !this.client) return null;
    return this.client.channels.cache.get(channelId) || await this.client.channels.fetch(channelId).catch(() => null);
  }
}

module.exports = new AzkarSchedulerSystem();
