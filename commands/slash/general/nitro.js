const { SlashCommandBuilder } = require("discord.js");
const { buildNitroDashboard } = require('../../../utils/features/nitroUtils');
const configProvider = require('../../../systems/core/configProvider');
const { t, getBotLang } = require('../../../utils/core/i18n');
module.exports = {
  data: new SlashCommandBuilder()
    .setName("nitro")
    .setDescription("عرض حالة النيترو (Show Nitro Status)")
    .addUserOption((option) =>
      option.setName("user").setDescription("المستخدم").setRequired(false)
    ),
  async slashExecute(interaction) {
    await interaction.deferReply();
    try {
      const user = interaction.options.getUser("user") || interaction.user;
      const result = await buildNitroDashboard(
        interaction.client,
        user,
        interaction.guild
      );
      if (result.error) {
        return interaction.editReply({
          content: result.error,
        });
      }
      await interaction.editReply({
        files: [{ attachment: result.buffer, name: "nitro-info.png" }],
      });
    } catch (error) {
      console.error("[Nitro Command] Error:", error);
      await interaction.editReply({
        content: t("admin.cmd_error", getBotLang(configProvider)),
      });
    }
  },
};
