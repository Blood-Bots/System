const configProvider = require('../../../systems/core/configProvider');
const { PermissionFlagsBits, ActionRowBuilder, StringSelectMenuBuilder, ComponentType } = require("discord.js");
const emojis = require("../../../data/emojis");
const { hasCommandAccess, getCommandAccessPosition, getEffectiveHighestPosition } = require('../../../utils/features/roleAccess');
const { t, getBotLang } = require('../../../utils/core/i18n');
const prefix = configProvider.get("PREFIX");
async function execute(client, message, args) {
  const lang = getBotLang(configProvider);
  try {
    if (!message.guild) {
      return message.reply(`${emojis.error} ${t("admin.guild_only", lang)}`);
    }
    if (!hasCommandAccess(message.member, "role", message.channel)) {
      return;
    }
    let targetArgIndex = -1;
    let target = null;
    if (message.mentions.members.size > 0) {
      target = message.mentions.members.first();
      targetArgIndex = args.findIndex((a) => a.includes(target.id));
    } else if (args[0]) {
      target = await message.guild.members.fetch(args[0].replace(/[<@!>]/g, "")).catch(() => null);
      if (target) targetArgIndex = 0;
    }

    if (!target) {
      return message.reply(
        `${emojis.error} ${t("admin.role_specify_user", lang, { prefix })}`
      );
    }

    const isOwner = message.author.id === message.guild.ownerId;
    let responseMsg = null;
    const sendResponse = async (content, components = [], interaction = null) => {
      const payload = { content, components };
      if (interaction) {
        return interaction.editReply(payload);
      }
      if (responseMsg) {
        return responseMsg.edit(payload);
      }
      responseMsg = await message.reply(payload);
      return responseMsg;
    };

    const roleArgs = [...args];
    if (targetArgIndex !== -1) {
      roleArgs.splice(targetArgIndex, 1);
    }
    const roleQuery = roleArgs.join(" ");
    let rolesMatched = [];
    const roleId = roleQuery.replace(/[<@&>]/g, "");
    const roleMention = message.mentions.roles.first();
    if (roleMention) {
      rolesMatched = [roleMention];
    } else if (roleQuery) {
      if (/^\d+$/.test(roleId)) {
        const r = await message.guild.roles.fetch(roleId).catch(() => null);
        if (r) rolesMatched = [r];
      }
      if (rolesMatched.length === 0) {
        const query = roleQuery.toLowerCase();
        const guildRoles = message.guild.roles.cache;
        const exactMatch = guildRoles.find((r) => r.name.toLowerCase() === query);
        if (exactMatch) {
          rolesMatched = [exactMatch];
        } else {
          rolesMatched = guildRoles
            .filter(
              (r) =>
                !r.managed &&
                r.name !== "@everyone" &&
                (r.name.toLowerCase().startsWith(query) ||
                  r.name.toLowerCase().includes(query))
            )
            .sort((a, b) => {
              const aStarts = a.name.toLowerCase().startsWith(query);
              const bStarts = b.name.toLowerCase().startsWith(query);
              if (aStarts && !bStarts) return -1;
              if (!aStarts && bStarts) return 1;
              return 0;
            })
            .first(25);
          if (!Array.isArray(rolesMatched)) {
             rolesMatched = rolesMatched ? [rolesMatched] : [];
          }
        }
      }
    }
    if (rolesMatched.length === 0) {
      return sendResponse(`${emojis.error} ${t("admin.role_not_found", lang, { prefix })}`);
    }
    const applyRole = async (targetRole, interaction = null) => {
      try {
        const execPos = getCommandAccessPosition(message.member, "role");
        const execEffPos = getEffectiveHighestPosition(message.member);
        const targetEffPos = getEffectiveHighestPosition(target);
        const botEffPos = getEffectiveHighestPosition(message.guild.members.me);
        if (targetRole.managed) {
          const msg = `${emojis.error} ${t("admin.role_managed", lang)}`;
          return sendResponse(msg, [], interaction);
        }
        const botOwners = configProvider.getArray("OWNER_ID") || [];
        if (
          (targetRole.permissions.has(PermissionFlagsBits.Administrator) ||
            targetRole.permissions.has(PermissionFlagsBits.ManageGuild)) &&
          !botOwners.includes(message.author.id)
        ) {
          const msg = `${emojis.error} ${t("admin.role_dangerous_perm", lang)}`;
          return sendResponse(msg, [], interaction);
        }
        if (!isOwner) {
          if (targetRole.position >= execEffPos) {
            const msg = `${emojis.error} ${t("admin.role_higher_than_user", lang)}`;
            return sendResponse(msg, [], interaction);
          }
        }
        if (!message.guild.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) {
          const msg = `${emojis.error} ${t("admin.role_bot_no_perm", lang)}`;
          return sendResponse(msg, [], interaction);
        }
        if (message.guild.members.me.roles.highest.position <= targetRole.position) {
          const msg = `${emojis.error} ${t("admin.role_higher_than_bot", lang)}`;
          return sendResponse(msg, [], interaction);
        }
        if (target.id === message.guild.ownerId) {
          const msg = `${emojis.error} ${t("admin.role_owner_target", lang)}`;
          return sendResponse(msg, [], interaction);
        }
        const hasRole = target.roles.cache.has(targetRole.id);
        if (hasRole) {
          await target.roles.remove(targetRole);
          const msg = `${emojis.success} ${t("admin.role_removed", lang, { role: targetRole.name, user: target.user.tag })}`;
          return sendResponse(msg, [], interaction);
        } else {
          await target.roles.add(targetRole);
          const msg = `${emojis.success} ${t("admin.role_added", lang, { role: targetRole.name, user: target.user.tag })}`;
          return sendResponse(msg, [], interaction);
        }
      } catch (err) {
        console.error("Error applying role:", err);
        const msg = `${emojis.error} ${t("admin.cmd_error", lang)}`;
        return sendResponse(msg, [], interaction);
      }
    };
    if (rolesMatched.length === 1) {
      await applyRole(rolesMatched[0]);
    } else {
      const menu = new StringSelectMenuBuilder()
        .setCustomId(`role_select_${message.id}`)
        .setPlaceholder(t("admin.role_select_placeholder", lang))
        .addOptions(
          rolesMatched.map((r) => {
            const nameEmoji = r.name.match(/(\p{Emoji_Presentation}|\p{Emoji}\uFE0F)/u)?.[0];
            return {
              label: r.name,
              value: r.id,
              emoji: r.unicodeEmoji ?? nameEmoji ?? undefined,
            };
          })
        );
      const row = new ActionRowBuilder().addComponents(menu);
      const response = await sendResponse(`${emojis.info} ${t("admin.role_multiple_found", lang)}`, [row]);
      const collector = response.createMessageComponentCollector({
        componentType: ComponentType.StringSelect,
        time: 60000,
        filter: (i) => i.user.id === message.author.id,
      });
      collector.on("collect", async (i) => {
        const selectedId = i.values[0];
        const selectedRole = message.guild.roles.cache.get(selectedId);
        if (!selectedRole) return;
        await i.update({ content: `${emojis.loading} ${t("admin.role_processing", lang)}`, components: [] });
        await applyRole(selectedRole, i);
        collector.stop();
      });
      collector.on("end", (collected, reason) => {
        if (reason === "time" && collected.size === 0) {
          sendResponse(`${emojis.error} ${t("admin.role_timeout", lang)}`, []);
        }
      });
    }
  } catch (error) {
    console.error("Error in role command:", error);
    await message.reply(`${emojis.error} ${t("admin.cmd_error", lang)}`);
  }
}
module.exports = {
  name: "role",
  description: "إدارة رتب الأعضاء (إعطاء/إزالة رتبة)",
  executeStr: "role",
  execute,
};
