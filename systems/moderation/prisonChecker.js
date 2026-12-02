const Prison = require('../../models/moderation/Prison');
const rolePermissions = require('../../config/rolePermissions');

async function startPrisonChecker(client) {
  const CHECK_INTERVAL = 30000; 

  setInterval(async () => {
    try {
      const now = new Date();
      const expiredPrisons = await Prison.find({
        expiresAt: { $lte: now },
      });

      for (const prison of expiredPrisons) {
        try {
          const guild = client.guilds.cache.get(prison.guildId);
          if (!guild) {
            await Prison.deleteOne({ _id: prison._id });
            continue;
          }

          const member = await guild.members.fetch(prison.userId).catch(() => null);
          if (!member) {
            await Prison.deleteOne({ _id: prison._id });
            continue;
          }

          const botMember = await guild.members.fetch(client.user.id);
          const finalRoles = new Set();

          finalRoles.add(guild.id);

          for (const [roleId, role] of member.roles.cache) {
            if (role.managed || role.position >= botMember.roles.highest.position) {
              finalRoles.add(roleId);
            }
          }

          if (prison.roles) {
            for (const roleId of prison.roles) {
              const role = guild.roles.cache.get(roleId);
              if (role) {
                if (!role.managed && role.position < botMember.roles.highest.position) {
                  finalRoles.add(roleId);
                }
              }
            }
          }

          const PRISON_ROLE_ID = rolePermissions.PRISON_ROLE_ID;
          for (const pid of PRISON_ROLE_ID) {
            finalRoles.delete(pid);
          }

          await member.roles.set(Array.from(finalRoles)).catch(err => {
            console.error(`[PrisonChecker] Error setting roles for ${prison.userId}:`, err);
          });

          await Prison.deleteOne({ _id: prison._id });
        } catch (error) {
          console.error(`Error removing prison for user ${prison.userId}:`, error);
        }
      }
    } catch (error) {
      console.error("Prison checker error:", error);
    }
  }, CHECK_INTERVAL);
}

module.exports = { startPrisonChecker };
