const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const Greet = require('../../../models/features/Greet');
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  data: new SlashCommandBuilder()
    .setName("greetdel")
    .setDescription("Set auto-delete time for welcome messages")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addIntegerOption((option) =>
      option
        .setName("seconds")
        .setDescription("1 to 15 seconds")
        .setMinValue(1)
        .setMaxValue(15)
        .setRequired(true)
    ),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    const guildId = interaction.guild.id;
    const seconds = interaction.options.getInteger("seconds");
    await Greet.findOneAndUpdate(
      { guildId },
      { deleteTime: seconds },
      { upsert: true, returnDocument: 'after' }
    );
    return interaction.reply({
      content: `${emojis.success} ${t("greet.del_set", lang, { seconds })}`,
      ephemeral: true,
    });
  },
};
