/**
 * Shared recurrence date expander for Admin & Mentor Available Time bulk generation.
 * Supports daily, weekly (with specific days_of_week), and monthly recurrence until endDate.
 */

export const VALID_REPEAT_TYPES = ['daily', 'weekly', 'monthly'];

export const SLOT_STATUS_LIST = [
  'available',
  'selected',
  'pending',
  'confirmed',
  'in_progress',
  'completed',
  'canceled',
  'reschedule',
  'expired',
];

export const SLOT_STATUS_SET = new Set(SLOT_STATUS_LIST);

export const INDONESIAN_DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function normalizeSlotStatus(raw, fallback = 'available') {
  const s = String(raw || fallback).trim().toLowerCase().replace(/\s+/g, '_');
  if (s === 'booked') return 'confirmed';
  if (s === 'cancelled' || s === 'blocked') return 'canceled';
  return SLOT_STATUS_SET.has(s) ? s : fallback;
}

export function getIndonesianDayName(dateStr) {
  if (!dateStr) return '-';
  const parts = String(dateStr).slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '-';
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return INDONESIAN_DAYS[d.getUTCDay()] || '-';
}

function parseUtcDate(dateStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || '').slice(0, 10));
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
    return null;
  }
  return d;
}

function formatUtcDate(d) {
  return d.toISOString().slice(0, 10);
}

/**
 * Expand recurring dates between startDate and endDate (inclusive).
 * @param {object} opts
 * @param {string} opts.startDate - YYYY-MM-DD
 * @param {string} opts.endDate - YYYY-MM-DD
 * @param {'daily'|'weekly'|'monthly'} [opts.repeatType='weekly']
 * @param {number} [opts.repeatInterval=1]
 * @param {number[]} [opts.daysOfWeek] - 0=Sun..6=Sat (used when repeatType='weekly')
 * @param {number} [opts.maxDates=120]
 * @returns {string[]} sorted YYYY-MM-DD dates
 */
export function expandRecurringDates({
  startDate,
  endDate,
  repeatType = 'weekly',
  repeatInterval = 1,
  daysOfWeek,
  maxDates = 120,
} = {}) {
  const start = parseUtcDate(startDate);
  const end = parseUtcDate(endDate || startDate);
  if (!start || !end || end < start) return [];

  const mode = VALID_REPEAT_TYPES.includes(String(repeatType || '').toLowerCase())
    ? String(repeatType).toLowerCase()
    : 'weekly';
  const interval = Math.max(1, Math.min(36, Math.floor(Number(repeatInterval) || 1)));
  const cap = Math.max(1, Math.min(366, Number(maxDates) || 120));
  const dates = [];

  if (mode === 'daily') {
    const cursor = new Date(start.getTime());
    let safety = 0;
    while (cursor <= end && dates.length < cap && safety < 400) {
      safety += 1;
      dates.push(formatUtcDate(cursor));
      cursor.setUTCDate(cursor.getUTCDate() + interval);
    }
    return dates;
  }

  if (mode === 'monthly') {
    const startYear = start.getUTCFullYear();
    const startMonth = start.getUTCMonth();
    const anchorDay = start.getUTCDate();
    for (let k = 0; k < 48 && dates.length < cap; k += 1) {
      const totalMonths = startYear * 12 + startMonth + k * interval;
      const year = Math.floor(totalMonths / 12);
      const month = totalMonths % 12;
      const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
      const targetDay = Math.min(anchorDay, lastDay);
      const candidate = new Date(Date.UTC(year, month, targetDay));
      if (candidate > end) break;
      if (candidate >= start) {
        dates.push(formatUtcDate(candidate));
      }
    }
    return dates;
  }

  // Default: weekly recurrence (respecting daysOfWeek & repeatInterval weeks)
  const allowedDays =
    Array.isArray(daysOfWeek) && daysOfWeek.length > 0
      ? new Set(daysOfWeek.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))
      : new Set([start.getUTCDay()]);
  if (allowedDays.size === 0) return [];

  // Anchor week start at Sunday of startDate's week in UTC
  const startWeekAnchor = new Date(start.getTime());
  startWeekAnchor.setUTCDate(startWeekAnchor.getUTCDate() - startWeekAnchor.getUTCDay());
  const msPerWeek = 7 * 24 * 60 * 60 * 1000;

  const cursor = new Date(start.getTime());
  let safety = 0;
  while (cursor <= end && dates.length < cap && safety < 400) {
    safety += 1;
    const weekDiff = Math.floor((cursor.getTime() - startWeekAnchor.getTime()) / msPerWeek);
    if (weekDiff % interval === 0 && allowedDays.has(cursor.getUTCDay())) {
      dates.push(formatUtcDate(cursor));
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}
