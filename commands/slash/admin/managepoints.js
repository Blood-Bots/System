const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const { addPoints } = require('../../../systems/core/statsSystem');
const emojis = require("../../../data/emojis");
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');

module.exports = {
  data: new SlashCommandBuilder()
    .setName("managepoints")
    .setDescription("إضافة أو خصم نقاط من عضو (Admin Only)")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption((option) =>
      option
        .setName("action")
        .setDescription("add or remove")
        .setRequired(true)
        .addChoices(
          { name: "Add", value: "add" },
          { name: "Remove", value: "remove" }
        )
    )
    .addUserOption((option) =>
      option.setName("user").setDescription("Target user").setRequired(true)
    )
    .addIntegerOption((option) =>
      option
        .setName("amount")
        .setDescription("Amount of points")
        .setRequired(true)
    ),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    const owners = configProvider.getArray("OWNER_ID");
    const isOwner = owners.includes(interaction.user.id);
    const isAdmin = interaction.memberPermissions?.has(PermissionFlagsBits.Administrator) || isOwner;

    if (!isAdmin) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.reset_points_admin", lang)}`,
        ephemeral: true,
      });
    }

    const action = interaction.options.getString("action");
    const targetUser = interaction.options.getUser("user");
    const amount = interaction.options.getInteger("amount");

    if (targetUser.bot) {
      return interaction.reply({
        content: `${emojis.error} ${t("admin.mp_bot", lang)}`,
        ephemeral: true,
      });
    }

    await interaction.deferReply();
    const finalAmount = action === "add" ? amount : -amount;
    const newPoints = await addPoints(
      targetUser.id,
      interaction.guild.id,
      finalAmount
    );

    const key = action === "add" ? "admin.managepoints_added" : "admin.managepoints_removed";
    await interaction.editReply(
      `${emojis.success} ${t(key, lang, { amount, user: targetUser.username, total: newPoints })}`
    );
  },
};
