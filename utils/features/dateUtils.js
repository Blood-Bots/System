function addMonths(date, months) {
  const result = new Date(date);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

function completedMonths(startDate, currentDate) {
  let months = Math.max(
    0,
    (currentDate.getUTCFullYear() - startDate.getUTCFullYear()) * 12 +
      currentDate.getUTCMonth() -
      startDate.getUTCMonth()
  );
  if (addMonths(startDate, months) > currentDate) months -= 1;
  return Math.max(0, months);
}

module.exports = { addMonths, completedMonths };
