const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasCommandAccess } = require("../../../utils/features/roleAccess");
const { sendWhoResult, resolveTargetUser } = require("../../../utils/features/whoLookup");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("who")
    .setDescription("عرض سجل الإجراءات التأديبية لأي عضو (بان، طرد، تايم أوت، رتب، إنذارات، سجن)")
    .setDefaultMemberPermissions(PermissionFlagsBits.ViewAuditLog)
    .addSubcommand(sub =>
      sub
        .setName("ban")
        .setDescription("فحص سجل الباند والحظر الخاص بالعضو")
        .addUserOption(opt => opt.setName("user").setDescription("العضو المراد فحصه").setRequired(false))
        .addStringOption(opt => opt.setName("user_id").setDescription("أيدي العضو في حال لم يكن متواجداً").setRequired(false))
    )
    .addSubcommand(sub =>
      sub
        .setName("role")
        .setDescription("فحص سجل تغييرات الرتب ومن منحها أو أزالها")
        .addUserOption(opt => opt.setName("user").setDescription("العضو المراد فحصه").setRequired(false))
        .addStringOption(opt => opt.setName("user_id").setDescription("أيدي العضو").setRequired(false))
    )
    .addSubcommand(sub =>
      sub
        .setName("kick")
        .setDescription("فحص سجل الطرد من السيرفر")
        .addUserOption(opt => opt.setName("user").setDescription("العضو المراد فحصه").setRequired(false))
        .addStringOption(opt => opt.setName("user_id").setDescription("أيدي العضو").setRequired(false))
    )
    .addSubcommand(sub =>
      sub
        .setName("timeout")
        .setDescription("فحص سجل التايم أوت / الإسكات")
        .addUserOption(opt => opt.setName("user").setDescription("العضو المراد فحصه").setRequired(false))
        .addStringOption(opt => opt.setName("user_id").setDescription("أيدي العضو").setRequired(false))
    )
    .addSubcommand(sub =>
      sub
        .setName("warn")
        .setDescription("فحص سجل الإنذارات والتحذيرات")
        .addUserOption(opt => opt.setName("user").setDescription("العضو المراد فحصه").setRequired(false))
        .addStringOption(opt => opt.setName("user_id").setDescription("أيدي العضو").setRequired(false))
    )
    .addSubcommand(sub =>
      sub
        .setName("prison")
        .setDescription("فحص سجل السجن التأديبي")
        .addUserOption(opt => opt.setName("user").setDescription("العضو المراد فحصه").setRequired(false))
        .addStringOption(opt => opt.setName("user_id").setDescription("أيدي العضو").setRequired(false))
    )
    .addSubcommand(sub =>
      sub
        .setName("all")
        .setDescription("فحص السجل التأديبي الشامل للعضو")
        .addUserOption(opt => opt.setName("user").setDescription("العضو المراد فحصه").setRequired(false))
        .addStringOption(opt => opt.setName("user_id").setDescription("أيدي العضو").setRequired(false))
    ),

  async slashExecute(interaction) {
    if (!interaction.guild) return;

    if (!hasCommandAccess(interaction.member, "who")) {
      return interaction.reply({
        content: `${emojis.error} ${t("moderation.who_no_perm", getBotLang(configProvider))}`,
        ephemeral: true
      });
    }

    await interaction.deferReply();

    const lang = getBotLang(configProvider);
    const subcommand = interaction.options.getSubcommand() || "all";
    const optionUser = interaction.options.getUser("user");
    const optionUserId = interaction.options.getString("user_id");

    let targetUser = optionUser;
    if (!targetUser && optionUserId) {
      targetUser = await resolveTargetUser(interaction.guild, optionUserId);
    }

    if (!targetUser) {
      return interaction.editReply({
        content: `${emojis.error} ${t("moderation.who_user_not_found", lang)}`
      });
    }

    try {
      await sendWhoResult({
        interaction,
        guild: interaction.guild,
        targetUser,
        action: subcommand
      });
    } catch (error) {
      const logger = require("../../../utils/core/logger");
      logger.error("SLASH_WHO", "Error executing who command", error);
      return interaction.editReply({
        content: `${emojis.error} ${t("admin.cmd_error", lang)}`
      });
    }
  }
};
