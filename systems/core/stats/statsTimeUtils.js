
function getEgyptOffsetHoursForDate(date) {
  const cairoStr = date.toLocaleString("en-US", { timeZone: "Africa/Cairo", hourCycle: "h23" });
  const utcStr = date.toLocaleString("en-US", { timeZone: "UTC", hourCycle: "h23" });
  const cairoDate = new Date(cairoStr);
  const utcDate = new Date(utcStr);
  return Math.round((cairoDate.getTime() - utcDate.getTime()) / (60 * 60 * 1000));
}

function getLastWeeklyReset(date = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hourCycle: "h23",
  });
  
  const parts = formatter.formatToParts(date);
  const map = {};
  parts.forEach(p => map[p.type] = p.value);
  
  const year = parseInt(map.year);
  const month = parseInt(map.month) - 1;
  const day = parseInt(map.day);
  const hour = parseInt(map.hour);
  
  const egyptUTC = new Date(Date.UTC(year, month, day, hour, 0, 0, 0));
  const currentDay = egyptUTC.getUTCDay();
  const currentHour = egyptUTC.getUTCHours();
  
  let diff = currentDay - 6;
  if (diff < 0) diff += 7;
  if (currentDay === 6 && currentHour < 2) {
    diff = 7;
  }
  
  const resetUTC = new Date(egyptUTC);
  resetUTC.setUTCDate(egyptUTC.getUTCDate() - diff);
  resetUTC.setUTCHours(2, 0, 0, 0);
  
  const resetLocalDate = new Date(Date.UTC(resetUTC.getUTCFullYear(), resetUTC.getUTCMonth(), resetUTC.getUTCDate(), resetUTC.getUTCHours(), 0, 0, 0));
  const offsetHours = getEgyptOffsetHoursForDate(resetLocalDate);
  return resetLocalDate.getTime() - (offsetHours * 60 * 60 * 1000);
}

function getLastDailyReset(date = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hourCycle: "h23",
  });
  
  const parts = formatter.formatToParts(date);
  const map = {};
  parts.forEach(p => map[p.type] = p.value);
  
  const year = parseInt(map.year);
  const month = parseInt(map.month) - 1;
  const day = parseInt(map.day);
  const hour = parseInt(map.hour);
  
  const egyptUTC = new Date(Date.UTC(year, month, day, hour, 0, 0, 0));
  const currentHour = egyptUTC.getUTCHours();
  
  const resetUTC = new Date(egyptUTC);
  resetUTC.setUTCHours(2, 0, 0, 0);
  if (currentHour < 2) {
    resetUTC.setUTCDate(egyptUTC.getUTCDate() - 1);
  }
  
  const resetLocalDate = new Date(Date.UTC(resetUTC.getUTCFullYear(), resetUTC.getUTCMonth(), resetUTC.getUTCDate(), resetUTC.getUTCHours(), 0, 0, 0));
  const offsetHours = getEgyptOffsetHoursForDate(resetLocalDate);
  return resetLocalDate.getTime() - (offsetHours * 60 * 60 * 1000);
}

function getLastMonthlyReset(date = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(date);
  const map = {};
  parts.forEach(p => map[p.type] = p.value);

  const year = parseInt(map.year);
  const month = parseInt(map.month) - 1;
  const day = parseInt(map.day);
  const hour = parseInt(map.hour);

  let targetYear = year;
  let targetMonth = month;

  if (day === 1 && hour < 2) {
    targetMonth = month - 1;
    if (targetMonth < 0) {
      targetMonth = 11;
      targetYear -= 1;
    }
  }

  const resetLocalDate = new Date(Date.UTC(targetYear, targetMonth, 1, 2, 0, 0, 0));
  const offsetHours = getEgyptOffsetHoursForDate(resetLocalDate);
  return resetLocalDate.getTime() - (offsetHours * 60 * 60 * 1000);
}

module.exports = { getEgyptOffsetHoursForDate, getLastWeeklyReset, getLastDailyReset, getLastMonthlyReset };