const fs = require("fs");
const path = require("path");
const { PermissionFlagsBits } = require("discord.js");

const emojis = require('../../../data/emojis');
const configProvider = require('../../core/configProvider');
const logger = require('../../../utils/core/logger');

const Ticket = require('../../../models/tickets/Ticket');
const ApplyTicket = require('../../../models/tickets/ApplyTicket');
const AdsTicket = require('../../../models/tickets/AdsTicket');
const StaffTicket = require('../../../models/tickets/StaffTicket');
const Counter = require('../../../models/guild/Counter');
const ResponsibilitiesTicket = require('../../../models/tickets/ResponsibilitiesTicket');
const GirlsApplyTicket = require('../../../models/tickets/GirlsApplyTicket');

function canManageTicket(member, currentTicket, staffOnly = false) {
  if (!member || !currentTicket) return false;

  const isAdmin = member.permissions.has(PermissionFlagsBits.Administrator);
  if (isAdmin) return true;

  const isOwner = member.id === currentTicket.userId;
  if (!staffOnly && isOwner) return true;

  let allowedRoles = [];
  const ticketType = currentTicket.ticketType || "";
  const applyType = currentTicket.applyType || "";

  if (ticketType === "Ads") {
    const adsRole = configProvider.get("ADS_SUPPORT_ROLE_ID");
    if (adsRole) {
      const roleId = Array.isArray(adsRole) ? adsRole[0] : adsRole;
      if (roleId) allowedRoles.push(String(roleId).trim());
    }
  } else if (ticketType === "Staff") {
    const staffRoles = configProvider.getArray("STAFF_ROLES");
    if (staffRoles && staffRoles.length > 0) {
      allowedRoles.push(...staffRoles);
    }
  } else if (applyType || ticketType === "تكت توثيق بنات" || ticketType === "Girls_Apply") {
    if (ticketType === "تكت توثيق بنات" || ticketType === "Girls_Apply") {
      const girlsRole = configProvider.get("GIRLS_APPLICATION_ROLE_ID");
      if (girlsRole) {
        const roleId = Array.isArray(girlsRole) ? girlsRole[0] : girlsRole;
        if (roleId) allowedRoles.push(String(roleId).trim());
      }
    } else {
      const applyRoles = configProvider.getArray("APPLY_ROLES");
      if (applyRoles && applyRoles.length > 0) {
        allowedRoles.push(...applyRoles);
      }
    }
  } else if (ticketType === "Responsibilities") {
    const respRole = configProvider.get("RESPONSIBILITIES_SUPPORT_ROLE_ID");
    if (respRole) {
      const roleId = Array.isArray(respRole) ? respRole[0] : respRole;
      if (roleId) allowedRoles.push(String(roleId).trim());
    }
  } else {
    const supportRoles = configProvider.getArray("SUPPORT_ROLES");
    if (supportRoles && supportRoles.length > 0) {
      allowedRoles.push(...supportRoles);
    }
  }

  const hasSupportRole = allowedRoles.some((roleId) =>
    member.roles.cache.has(roleId)
  );

  return hasSupportRole;
}

async function nextTicket() {
  try {
    const count = await Counter.getNextSequence("ticket");
    return count;
  } catch (error) {
    console.error("[TicketSystem] Error getting next ticket number:", error);
    throw error;
  }
}

async function loadTickets() {
  try {
    const tickets = await Ticket.find({});
    return tickets;
  } catch (error) {
    console.error("[TicketSystem] Error loading tickets:", error);
    return [];
  }
}

async function saveTicket(channelId, data) {
  try {
    const { ticketCache } = require('../../../utils/core/cache');
    ticketCache.delete(channelId);

    const { _id, __v, ...updateData } = data;

    let ticket = await Ticket.findOneAndUpdate(
      { channelId },
      { $set: updateData },
      { returnDocument: 'after', runValidators: true }
    );

    if (ticket) return ticket;

    ticket = await ApplyTicket.findOneAndUpdate(
      { channelId },
      { $set: updateData },
      { returnDocument: 'after', runValidators: true }
    );

    if (ticket) return ticket;

    ticket = await AdsTicket.findOneAndUpdate(
      { channelId },
      { $set: updateData },
      { returnDocument: 'after', runValidators: true }
    );

    if (ticket) return ticket;

    ticket = await StaffTicket.findOneAndUpdate(
      { channelId },
      { $set: updateData },
      { returnDocument: 'after', runValidators: true }
    );

    if (ticket) return ticket;

    ticket = await ResponsibilitiesTicket.findOneAndUpdate(
      { channelId },
      { $set: updateData },
      { returnDocument: 'after', runValidators: true }
    );

    if (ticket) return ticket;

    ticket = await GirlsApplyTicket.findOneAndUpdate(
      { channelId },
      { $set: updateData },
      { returnDocument: 'after', runValidators: true }
    );

    if (ticket) return ticket;

    try {
      const newTicket = await Ticket.create({
        channelId,
        ...updateData,
      });
      return newTicket;
    } catch (err) {
      if (err.code === 11000) {
        return await Ticket.findOne({ channelId }).lean();
      }
      throw err;
    }
  } catch (error) {
    console.error("[TicketSystem] Error saving ticket:", error);
    throw error;
  }
}

function timeAgo(timestamp) {
  const unixTimestamp = Math.floor(timestamp / 1000);
  return `<t:${unixTimestamp}:R>`;
}

function getTicketTypeEmoji(ticketType) {
  const type = ticketType.toLowerCase();
  if (type === "help") return emojis.info;
  if (type === "prize") return emojis.celebration;
  if (type === "complaint") return emojis.warn;

  return emojis.ticket;
}

async function getTicketData(channel) {
  try {
    const channelId = channel.id || channel;

    const { ticketCache } = require('../../../utils/core/cache');
    if (ticketCache.has(channelId)) {
      const cached = ticketCache.get(channelId);
      return cached === "NOT_A_TICKET" ? null : cached;
    }

    let ticket = await Ticket.findOne({ channelId }).lean();
    if (ticket) {
      ticketCache.set(channelId, ticket);
      return ticket;
    }

    ticket = await ApplyTicket.findOne({ channelId }).lean();
    if (ticket) {
      ticketCache.set(channelId, ticket);
      return ticket;
    }

    ticket = await AdsTicket.findOne({ channelId }).lean();
    if (ticket) {
      ticketCache.set(channelId, ticket);
      return ticket;
    }

    ticket = await ResponsibilitiesTicket.findOne({ channelId }).lean();
    if (ticket) {
      ticketCache.set(channelId, ticket);
      return ticket;
    }

    ticket = await StaffTicket.findOne({ channelId }).lean();
    if (ticket) {
      ticketCache.set(channelId, ticket);
      return ticket;
    }

    ticket = await GirlsApplyTicket.findOne({ channelId }).lean();
    if (ticket) {
      ticketCache.set(channelId, ticket);
      return ticket;
    }

    if (channel.guild) {
      const topic = channel.topic;
      if (topic) {
        if (topic.includes("Ticket Info:")) {
          const ownerIdMatch = topic.match(/OwnerID:(\d+)/);
          const typeMatch = topic.match(/Type:([^|]+)/);
          const numberMatch = topic.match(/Number:(\d+)/);

          if (ownerIdMatch && typeMatch && numberMatch) {
            const recoveredData = {
              number: parseInt(numberMatch[1]),
              userId: ownerIdMatch[1],
              ticketType: typeMatch[1].trim(),
              createdAt: channel.createdTimestamp,
              claimedBy: null,
              closed: false,
              addedUsers: [],
            };
            await saveTicket(channelId, recoveredData);
            logger.success("TICKETS", `Recovered ticket ${channel.name} from Topic`);
            return recoveredData;
          }
        } else if (topic.includes("Admin Application Info:")) {
          const ownerIdMatch = topic.match(/OwnerID:(\d+)/);
          const typeMatch = topic.match(/Type:([^|]+)/);
          const numberMatch = topic.match(/Number:(\d+)/);

          if (ownerIdMatch && typeMatch && numberMatch) {
            const recoveredData = {
              number: parseInt(numberMatch[1]),
              userId: ownerIdMatch[1],
              applyType: typeMatch[1].trim(),
              createdAt: channel.createdTimestamp,
              claimedBy: null,
              closed: false,
              addedUsers: [],
            };
            try {
              await ApplyTicket.create({
                channelId,
                ...recoveredData,
              });
            } catch (err) {
              if (err.code !== 11000) console.error("Error recovering apply ticket:", err);
            }
            logger.success("TICKETS", `Recovered support ticket ${channel.name} from Topic`);
            return recoveredData;
          }
        }
      }

      if (
        channel.name.startsWith("ticket-") ||
        channel.name.startsWith("apply-") ||
        channel.name.startsWith("ads-") ||
        channel.name.startsWith("staff-")
      ) {
        const isApply = channel.name.startsWith("apply-");
        const isStaff = channel.name.startsWith("staff-");
        const nameParts = channel.name.split("-");
        const numberStr = nameParts[nameParts.length - 1];

        if (/^\d+$/.test(numberStr)) {
          const number = parseInt(numberStr);
          const typeStr = nameParts.slice(1, -1).join("-");

          const overwrites = channel.permissionOverwrites.cache;
          let possibleOwnerId = null;

          const supportRoles = configProvider.getArray("SUPPORT_ROLES");
          const applyRoles = configProvider.get("GIRLS_APPLICATION_ROLE_ID")
            ? [String(configProvider.get("GIRLS_APPLICATION_ROLE_ID")).trim()]
            : [];
          const excludedRoles = [...supportRoles, ...applyRoles];

          for (const [id, overwrite] of overwrites) {
            if (id === channel.guild.id) continue;
            if (excludedRoles.includes(id)) continue;
            if (id === channel.guild.members.me?.id) continue;

            if (overwrite.allow.has(PermissionFlagsBits.ViewChannel)) {
              possibleOwnerId = id;
              break;
            }
          }

          if (possibleOwnerId) {
            const recoveredData = {
              number: number,
              userId: possibleOwnerId,
              createdAt: channel.createdTimestamp,
              claimedBy: null,
              closed: false,
              addedUsers: [],
            };

            if (isApply) {
              recoveredData.applyType = typeStr || "Admin";
              try {
                await ApplyTicket.create({
                  channelId,
                  ...recoveredData,
                });
              } catch (err) {
                if (err.code !== 11000) console.error("Error recovering apply ticket:", err);
              }
              return recoveredData;
            } else if (isStaff) {
              recoveredData.ticketType = "Staff";
              try {
                await StaffTicket.create({
                  channelId,
                  ...recoveredData,
                });
              } catch (err) {
                if (err.code !== 11000) console.error("Error recovering staff ticket:", err);
              }
              return recoveredData;
            } else {
              recoveredData.ticketType = typeStr || "Unknown";
              await saveTicket(channelId, recoveredData);
              return recoveredData;
            }
          }
        }
      }
    }
    ticketCache.set(channelId, "NOT_A_TICKET");
  } catch (error) {
    console.error(`[TicketSystem] getTicketData Error:`, error);
  }
  return null;
}

const claimTimestamps = new Map();

function setClaimTimestamp(channelId, userId) {
  claimTimestamps.set(channelId, { userId, claimedAt: Date.now(), responded: false });
}

function getClaimEntry(channelId, userId) {
  const entry = claimTimestamps.get(channelId);
  if (!entry) return null;
  if (userId && entry.userId !== userId) return null;
  return entry;
}

function getClaimTimestamp(channelId, userId) {
  const entry = getClaimEntry(channelId, userId);
  return entry ? entry.claimedAt : null;
}

function markClaimResponded(channelId, userId) {
  const entry = getClaimEntry(channelId, userId);
  if (entry) entry.responded = true;
}

function clearClaimTimestamp(channelId) {
  claimTimestamps.delete(channelId);
}

async function claimTicket(channelId, userId) {
  const models = [Ticket, ApplyTicket, AdsTicket, StaffTicket, ResponsibilitiesTicket, GirlsApplyTicket];
  for (const Model of models) {
    const ticket = await Model.findOneAndUpdate(
      { channelId, closed: { $ne: true }, $or: [{ claimedBy: null }, { claimedBy: { $exists: false } }] },
      { $set: { claimedBy: userId } },
      { returnDocument: 'after', runValidators: true }
    ).lean();
    if (ticket) {
      claimTimestamps.set(channelId, { userId, claimedAt: Date.now() });
      const { ticketCache } = require('../../../utils/core/cache');
      ticketCache.set(channelId, ticket);
      return ticket;
    }
  }
  return null;
}

async function unclaimTicket(channelId, userId) {
  const models = [Ticket, ApplyTicket, AdsTicket, StaffTicket, ResponsibilitiesTicket, GirlsApplyTicket];
  for (const Model of models) {
    const ticket = await Model.findOneAndUpdate(
      { channelId, claimedBy: userId },
      { $set: { claimedBy: null } },
      { returnDocument: 'after', runValidators: true }
    ).lean();
    if (ticket) {
      claimTimestamps.delete(channelId);
      const { ticketCache } = require('../../../utils/core/cache');
      ticketCache.set(channelId, ticket);
      return ticket;
    }
  }
  return null;
}

module.exports = {
  canManageTicket,
  nextTicket,
  loadTickets,
  saveTicket,
  timeAgo,
  getTicketTypeEmoji,
  getTicketData,
  claimTicket,
  unclaimTicket,
  setClaimTimestamp,
  getClaimEntry,
  getClaimTimestamp,
  markClaimResponded,
  clearClaimTimestamp
};
