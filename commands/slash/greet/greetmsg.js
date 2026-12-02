const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const Greet = require('../../../models/features/Greet');
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  data: new SlashCommandBuilder()
    .setName("greetmsg")
    .setDescription("Set the welcome message")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption((option) =>
      option
        .setName("text")
        .setDescription("Variables: %user%, %server%")
        .setRequired(true)
    ),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    const guildId = interaction.guild.id;
    const newMsg = interaction.options.getString("text");
    await Greet.findOneAndUpdate(
      { guildId },
      { message: newMsg },
      { upsert: true, returnDocument: 'after' }
    );
    return interaction.reply({
      content: `${emojis.success} ${t("greet.msg_updated", lang, { msg: newMsg })}`,
      ephemeral: true,
    });
  },
};
