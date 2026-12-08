const IST_OFFSET_MS = 330 * 60 * 1000;

/**
 * Normalizes a date string (YYYY-MM-DD or ISO) to UTC midnight.
 * Returns null if invalid.
 */
const parseUtcMidnight = (value) => {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(
    Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate())
  );
};

/**
 * Returns today's UTC midnight Date corresponding to the current calendar date in IST (Asia/Kolkata)
 * and current minutes since midnight in IST.
 */
const getIstClock = () => {
  const istNow = new Date(Date.now() + IST_OFFSET_MS);
  const todayIstUtc = new Date(
    Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate())
  );
  const currentMinutesIst = istNow.getUTCHours() * 60 + istNow.getUTCMinutes();
  const todayIso = todayIstUtc.toISOString().split('T')[0];

  return { todayIstUtc, todayIso, currentMinutesIst };
};

/**
 * Checks whether a date + HH:MM slot has already passed in IST.
 */
const isSlotPastIst = (utcMidnightDate, timeSlot) => {
  const { todayIstUtc, currentMinutesIst } = getIstClock();
  if (utcMidnightDate < todayIstUtc) return true;
  if (utcMidnightDate > todayIstUtc) return false;

  const [hours, minutes] = String(timeSlot).split(':').map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return false;
  return hours * 60 + minutes <= currentMinutesIst;
};

module.exports = {
  parseUtcMidnight,
  getIstClock,
  isSlotPastIst,
};
