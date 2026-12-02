const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  EmbedBuilder,
} = require("discord.js");
const Giveaway = require('../../../models/features/Giveaway');
const { endGiveaway, parseDuration, buildGiveawayDescription } = require('../../../utils/features/giveawayUtils');
const emojis = require("../../../data/emojis");
const logger = require('../../../utils/core/logger');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');

module.exports = {
  data: new SlashCommandBuilder()
    .setName("gstart")
    .setDescription("Start a giveaway with optional requirements and multipliers")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption((option) =>
      option
        .setName("duration")
        .setDescription("Duration (e.g. 1m, 1h, 1d, 2mo)")
        .setRequired(true)
    )
    .addIntegerOption((option) =>
      option
        .setName("winners")
        .setDescription("Number of winners")
        .setMinValue(1)
        .setMaxValue(25)
        .setRequired(true)
    )
    .addStringOption((option) =>
      option.setName("prize").setDescription("Prize name").setRequired(true)
    )
    .addBooleanOption((option) =>
      option
        .setName("booster_only")
        .setDescription("Allow only Server Boosters to enter (للبوستر فقط)")
        .setRequired(false)
    )
    .addRoleOption((option) =>
      option
        .setName("required_role")
        .setDescription("Require a specific role to enter (رتبة مطلوبة للدخول)")
        .setRequired(false)
    )
    .addIntegerOption((option) =>
      option
        .setName("min_messages")
        .setDescription("Minimum total messages in server to enter (حد أدنى للرسائل)")
        .setMinValue(1)
        .setRequired(false)
    )
    .addIntegerOption((option) =>
      option
        .setName("booster_multiplier")
        .setDescription("Extra chances for Server Boosters, e.g. 2, 3 (مضاعف فرص البوستر)")
        .setMinValue(2)
        .setMaxValue(10)
        .setRequired(false)
    ),

  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    const durationStr = interaction.options.getString("duration");
    const winnerCount = interaction.options.getInteger("winners");
    const prize = interaction.options.getString("prize");
    const duration = parseDuration(durationStr);

    if (!duration) {
      return interaction.reply({
        content: `${emojis.error} ${t("giveaway.gstart_invalid_duration", lang)}`,
        ephemeral: true,
      });
    }

    if (duration < 10000) {
      return interaction.reply({
        content: `${emojis.error} ${t("giveaway.gstart_short_dur", lang)}`,
        ephemeral: true,
      });
    }

    const MAX_DURATION = 62 * 24 * 60 * 60 * 1000; // شهرين (up to 62 days)
    if (duration > MAX_DURATION) {
      return interaction.reply({
        content: `${emojis.error} ${t("giveaway.gstart_max_dur", lang)}`,
        ephemeral: true,
      });
    }

    const boosterOnly = interaction.options.getBoolean("booster_only") || false;
    const requiredRole = interaction.options.getRole("required_role");
    const minMessages = interaction.options.getInteger("min_messages") || 0;
    const boosterMultiplier = interaction.options.getInteger("booster_multiplier") || 1;

    const requirements = {
      requiredRoleId: requiredRole ? requiredRole.id : null,
      minMessages,
      boosterOnly,
    };

    const multipliers = {
      boosterMultiplier,
      roles: [],
    };

    const endTime = Date.now() + duration;
    const host = interaction.user;

    const description = buildGiveawayDescription({
      hostId: host.id,
      endTime,
      winnerCount,
      requirements,
      multipliers,
      isEnded: false,
    });

    const embed = new EmbedBuilder()
      .setAuthor({
        name: prize,
        iconURL: interaction.guild.iconURL({ dynamic: true }),
      })
      .setDescription(description)
      .setColor("#3a4a68")
      .setFooter({ text: t("giveaway.gstart_footer", lang, { count: winnerCount }) })
      .setTimestamp(endTime);

    await interaction.reply({
      content: `${emojis.party} ${t("giveaway.gstart_started", lang)} ${emojis.party}`,
      embeds: [embed],
    });

    const message = await interaction.fetchReply();
    await message.react(emojis.party);

    await Giveaway.create({
      guildId: interaction.guildId,
      channelId: interaction.channelId,
      messageId: message.id,
      hostId: host.id,
      prize,
      winnerCount,
      endTime,
      ended: false,
      requirements,
      multipliers,
    });

    if (duration < 2147483647) {
      setTimeout(async () => {
        const g = await Giveaway.findOne({ messageId: message.id });
        if (g && !g.ended) {
          await endGiveaway(interaction.client, g, message.id);
        }
      }, duration);
    } else {
      logger.info("GIVEAWAY", `Giveaway ${message.id} scheduled for long duration (${duration}ms), relying on database check.`);
    }
  },
};
