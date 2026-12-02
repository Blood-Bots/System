const {
  AttachmentBuilder,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  TextDisplayBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags
} = require("discord.js");
const fs = require("fs");
const path = require("path");
const { getTopUsers } = require('../core/statsSystem');
const emojis = require('../../data/emojis');
const { renderActivityImage } = require('../../utils/features/leaderboardImage');
const configProvider = require('../core/configProvider');
const { t, getBotLang } = require('../../utils/core/i18n');

function addTransparentSeparator(container) {
  if (typeof container.addSeparatorComponents === 'function') {
    container.addSeparatorComponents({ type: 14, spacing: 1, divider: true });
    return;
  }
  container.addComponents({ type: 14, spacing: 1, divider: true });
}

let hasSentToday = false;
const SALARY_TIERS_CONFIG = "";

function parseAmount(amtVal) {
  if (typeof amtVal === 'number') return amtVal;
  if (typeof amtVal !== 'string') return 0;

  const lowerAmt = amtVal.trim().toLowerCase();
  if (lowerAmt.endsWith('m')) {
    return parseFloat(lowerAmt.replace('m', '')) * 1_000_000;
  } else if (lowerAmt.endsWith('k')) {
    return parseFloat(lowerAmt.replace('k', '')) * 1_000;
  } else if (lowerAmt.endsWith('b')) {
    return parseFloat(lowerAmt.replace('b', '')) * 1_000_000_000;
  }
  return parseFloat(lowerAmt) || 0;
}

function parseSalaryTiers(input) {
  const tiers = [];

  if (typeof input === 'object' && input !== null && !Array.isArray(input)) {
    for (const [msgKey, amtVal] of Object.entries(input)) {
      const messages = parseInt(msgKey, 10);
      const amount = parseAmount(amtVal);
      if (!isNaN(messages) && !isNaN(amount) && messages > 0) {
        tiers.push({ messages, amount });
      }
    }
  } else if (Array.isArray(input)) {
    for (const item of input) {
      if (typeof item === 'object' && item.messages && item.amount) {
        tiers.push(item);
      } else if (typeof item === 'string') {
        const [msgStr, amtStr] = item.split('=').map(s => s?.trim());
        const messages = parseInt(msgStr, 10);
        const amount = parseAmount(amtStr);
        if (!isNaN(messages) && !isNaN(amount) && messages > 0) {
          tiers.push({ messages, amount });
        }
      }
    }
  } else if (typeof input === 'string') {
    const parts = input.split(/,|\n/);
    for (const part of parts) {
      const [msgStr, amtStr] = part.split('=').map(s => s?.trim());
      const messages = parseInt(msgStr, 10);
      const amount = parseAmount(amtStr);
      if (!isNaN(messages) && !isNaN(amount) && messages > 0) {
        tiers.push({ messages, amount });
      }
    }
  }

  return tiers.sort((a, b) => a.messages - b.messages);
}

function calculateSalaryAmount(msgs, tiersInput) {
  const input = tiersInput !== undefined ? tiersInput : (configProvider.get("SALARY_TIERS") || process.env.SALARY_TIERS || "");
  const tiers = parseSalaryTiers(input);
  if (tiers.length === 0 || msgs <= 0) return 0;

  if (msgs <= tiers[0].messages) {
    const rate = tiers[0].amount / tiers[0].messages;
    return msgs * rate;
  }

  if (msgs >= tiers[tiers.length - 1].messages) {
    const last = tiers[tiers.length - 1];
    if (tiers.length === 1) {
      const rate = last.amount / last.messages;
      return msgs * rate;
    }
    const prev = tiers[tiers.length - 2];
    const marginalRate = (last.amount - prev.amount) / (last.messages - prev.messages);
    return last.amount + (msgs - last.messages) * marginalRate;
  }

  for (let i = 0; i < tiers.length - 1; i++) {
    const t1 = tiers[i];
    const t2 = tiers[i + 1];
    if (msgs >= t1.messages && msgs <= t2.messages) {
      const rate = (t2.amount - t1.amount) / (t2.messages - t1.messages);
      return t1.amount + (msgs - t1.messages) * rate;
    }
  }

  return 0;
}

function formatDuration(ms) {
  const seconds = Math.floor((ms / 1000) % 60);
  const minutes = Math.floor((ms / (1000 * 60)) % 60);
  const hours = Math.floor((ms / (1000 * 60 * 60)) % 24);
  const days = Math.floor(ms / (1000 * 60 * 60 * 24));
  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (seconds > 0) parts.push(`${seconds}s`);
  return parts.length > 0 ? parts.join("&") : "0s";
}

function startAutoTopMessage(client) {
  setInterval(async () => {
    try {
      const now = new Date();
      const egyptStr = now.toLocaleString("en-US", { timeZone: "Africa/Cairo", hourCycle: "h23" });
      const [datePart, timePart] = egyptStr.split(", ");
      const [egyptHour, egyptMinute] = timePart.split(":").map(Number);

      if (egyptHour === 0 && egyptMinute === 0) {
        if (hasSentToday) return;
        hasSentToday = true;

        const channelId = configProvider.get("AUTO_TOP_CHANNEL_ID") || process.env.AUTO_TOP_CHANNEL_ID;
        if (!channelId) return;

        const channel = await client.channels.fetch(channelId).catch(() => null);
        if (!channel) return;

        const guildId = configProvider.get("GUILD_ID");
        const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
        if (!guild || channel.guild?.id !== guild.id) return;

        const rawTop = await getTopUsers(guild.id, "messages", "daily", 250);

        const eligibleUsers = [];
        for (const u of rawTop) {
          if (!u.messages || !u.messages.daily || u.messages.daily <= 0) continue;

          const member = await guild.members.fetch(u.userId).catch(() => null);
          if (!member || member.user.bot) continue;
          if (member.permissions.has("Administrator")) continue;

          eligibleUsers.push(u);
          if (eligibleUsers.length >= 10) break;
        }

        const topMessages = eligibleUsers;

        const container = new ContainerBuilder();
        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`# ◉ TOP TEXT - YESTERDAY\nServer Leaderboard • Yesterday`)
        );
        addTransparentSeparator(container);

        if (topMessages.length === 0) {
          container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(t('general.autotop_no_data', getBotLang(configProvider)))
          );
        } else {
          topMessages.forEach((u, index) => {
            const rank = index + 1;
            const count = Number(u.messages.daily || 0).toLocaleString('en-US');
            container.addTextDisplayComponents(
              new TextDisplayBuilder().setContent(`✦ | #${rank} <@${u.userId}> - Messages: **${count}**`)
            );
            if (index < topMessages.length - 1) {
              addTransparentSeparator(container);
            }
          });
        }

        addTransparentSeparator(container);
        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`-# Page 1 of 1 • Yesterday`)
        );

        const initialFiles = [];
        try {
          const chartBuffer = await renderActivityImage({ guild, metric: 'text' }).catch(() => null);

          if (chartBuffer) {
            addTransparentSeparator(container);
            const chartAttachment = new AttachmentBuilder(chartBuffer, { name: "activity-dashboard.png" });
            initialFiles.push(chartAttachment);

            const mediaItem = new MediaGalleryItemBuilder()
              .setURL("attachment://activity-dashboard.png")
              .setDescription("Server activity dashboard");
            const media = new MediaGalleryBuilder().addItems(mediaItem);
            container.addMediaGalleryComponents(media);
            addTransparentSeparator(container);
          }
        } catch (err) {
          console.error("Failed to generate statistics chart for auto top message:", err);
        }

        const buttons = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId('top_prev').setLabel('‹').setStyle(ButtonStyle.Secondary).setDisabled(true),
          new ButtonBuilder().setCustomId('top_next').setLabel('›').setStyle(ButtonStyle.Secondary).setDisabled(true),
        );
        container.addActionRowComponents(buttons);

        await channel.send({
          components: [container],
          files: initialFiles,
          flags: MessageFlags.IsComponentsV2,
          allowedMentions: { parse: [] }
        });

        const salaryTiersConfig = configProvider.get("SALARY_TIERS") || process.env.SALARY_TIERS || "";
        const parsedTiers = parseSalaryTiers(salaryTiersConfig);

        if (parsedTiers.length > 0) {
          const SalaryLog = require('../../models/features/SalaryLog');
          const todayStart = new Date();
          todayStart.setUTCHours(0, 0, 0, 0);

          for (const user of topMessages) {
            const msgs = user.messages?.daily || 0;
            if (msgs < 500) continue;

            const totalAmount = calculateSalaryAmount(msgs, parsedTiers);
            if (totalAmount <= 0) continue;

            const mValue = totalAmount / 1_000_000;
            const roundedM = Math.round(mValue * 100) / 100;
            const formattedAmount = roundedM + "m";

            await channel.send(`#credit <@${user.userId}> ${formattedAmount}`);

            await SalaryLog.create({
              guildId: guild.id,
              userId: user.userId,
              date: todayStart,
              messages: msgs,
              amount: totalAmount,
              formattedAmount,
              sentAt: new Date()
            }).catch(err => console.error("Error creating SalaryLog:", err));

            await new Promise(r => setTimeout(r, 1500));
          }
        }
      } else {
        if (egyptHour !== 0 || egyptMinute !== 0) {
          hasSentToday = false;
        }
      }
    } catch (error) {
      console.error("Error in auto top message system:", error);
    }
  }, 30 * 1000);
}

module.exports = { startAutoTopMessage, calculateSalaryAmount, parseSalaryTiers, SALARY_TIERS_CONFIG };
