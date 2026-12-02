const { 
  SlashCommandBuilder, 
  PermissionFlagsBits, 
  EmbedBuilder, 
  ActionRowBuilder, 
  ButtonBuilder, 
  ButtonStyle,
  ComponentType
} = require("discord.js");
const AutoReply = require('../../../models/automation/AutoReply');
const emojis = require("../../../data/emojis");
const configProvider = require("../../../systems/core/configProvider");
const { t, getBotLang } = require("../../../utils/core/i18n");
module.exports = {
  data: new SlashCommandBuilder()
    .setName("clearautoreply")
    .setDescription("حذف جميع الردود التلقائية للسيرفر / Delete all guild auto replies")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setDMPermission(false),
  async slashExecute(interaction) {
    const lang = getBotLang(configProvider);
    try {
      const embed = new EmbedBuilder()
        .setTitle(`${emojis.warning || `${emojis.warning}`} ${lang === "en" ? "Warning" : "تحذير"}`)
        .setDescription(t("system.clear_ar_confirm", lang))
        .setColor("#ffcc00");
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("clearautoreply:confirm")
          .setLabel(t("common.save", lang))
          .setEmoji(emojis.success || `${emojis.success}`)
          .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
          .setCustomId("clearautoreply:cancel")
          .setLabel(t("common.cancel", lang))
          .setEmoji(emojis.error || `${emojis.error}`)
          .setStyle(ButtonStyle.Secondary)
      );
      const response = await interaction.reply({
        embeds: [embed],
        components: [row]
      });
      const filter = (i) => i.user.id === interaction.user.id;
      const collector = response.createMessageComponentCollector({
        filter,
        componentType: ComponentType.Button,
        time: 15000
      });
      collector.on("collect", async (i) => {
        try {
          if (i.customId === "clearautoreply:confirm") {
            const result = await AutoReply.deleteMany({
              guildId: interaction.guild.id,
            });
            const disabledRow = ActionRowBuilder.from(row);
            disabledRow.components.forEach(btn => btn.setDisabled(true));
            const successEmbed = new EmbedBuilder()
              .setTitle(`${emojis.success} ${t("system.clear_ar_success_title", lang)}`)
              .setDescription(t("system.clear_ar_success", lang, { count: result.deletedCount }))
              .setColor("#2ecc71");
            await i.update({
              embeds: [successEmbed],
              components: [disabledRow]
            });
            collector.stop("confirmed");
          } else if (i.customId === "clearautoreply:cancel") {
            const disabledRow = ActionRowBuilder.from(row);
            disabledRow.components.forEach(btn => btn.setDisabled(true));
            const cancelEmbed = new EmbedBuilder()
              .setTitle(`${emojis.info} ${t("system.clear_ar_cancel_title", lang)}`)
              .setDescription(t("system.clear_ar_cancel_desc", lang))
              .setColor("#3498db");
            await i.update({
              embeds: [cancelEmbed],
              components: [disabledRow]
            });
            collector.stop("canceled");
          }
        } catch (err) {
          console.error("[clearautoreply Button Click Error]:", err);
        }
      });
      collector.on("end", async (collected, reason) => {
        if (reason === "time") {
          try {
            const disabledRow = ActionRowBuilder.from(row);
            disabledRow.components.forEach(btn => btn.setDisabled(true));
            const timeoutEmbed = new EmbedBuilder()
              .setTitle(`${emojis.info} ${t("system.clear_ar_timeout_title", lang)}`)
              .setDescription(t("system.clear_ar_timeout_desc", lang))
              .setColor("#95a5a6");
            await interaction.editReply({
              embeds: [timeoutEmbed],
              components: [disabledRow]
            });
          } catch (err) {
          }
        }
      });
    } catch (error) {
      console.error("Error in clearautoreply slash command:", error);
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
      } else {
        await interaction.reply({ content: `${emojis.error} ${t("admin.cmd_error", lang)}`, ephemeral: true });
      }
    }
  },
};
