export const SHOP_TIMEZONE = 'Asia/Kolkata';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidDateString(dateStr: string): boolean {
  if (!DATE_RE.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isValidMonthString(monthStr: string): boolean {
  if (!MONTH_RE.test(monthStr)) return false;
  const [, m] = monthStr.split('-').map(Number);
  return m >= 1 && m <= 12;
}

export function isValidTimeString(timeStr: string): boolean {
  return TIME_RE.test(timeStr);
}

export function getCurrentISTDateString(now: Date = new Date()): string {
  // en-CA formats reliably as YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: SHOP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function getCurrentISTTimeString(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: SHOP_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${hour === '24' ? '00' : hour}:${minute}`;
}

export function getCurrentISTMonthString(now: Date = new Date()): string {
  return getCurrentISTDateString(now).slice(0, 7);
}

export function istDateTimeToUtcDate(
  dateStr: string,
  timeStr: string = '00:00'
): Date {
  if (!isValidDateString(dateStr)) {
    throw new Error(`Invalid IST date string: ${dateStr}`);
  }
  const safeTime = isValidTimeString(timeStr) ? timeStr : '00:00';
  return new Date(`${dateStr}T${safeTime}:00+05:30`);
}

export function getISTMonthRange(monthStr: string): {
  startDate: string;
  endDate: string;
} {
  if (!isValidMonthString(monthStr)) {
    throw new Error(`Invalid month string: ${monthStr}`);
  }
  const [y, m] = monthStr.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const dd = String(lastDay).padStart(2, '0');
  return {
    startDate: `${monthStr}-01`,
    endDate: `${monthStr}-${dd}`,
  };
}

export function addDaysToDateString(dateStr: string, deltaDays: number): string {
  if (!isValidDateString(dateStr)) {
    throw new Error(`Invalid date string: ${dateStr}`);
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function getISTWeekRange(dateStr: string): {
  startDate: string;
  endDate: string;
} {
  if (!isValidDateString(dateStr)) {
    throw new Error(`Invalid date string: ${dateStr}`);
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  // Monday-based week (Mon = 1 .. Sun = 7)
  const dayOfWeek = dt.getUTCDay() === 0 ? 7 : dt.getUTCDay();
  const startDate = addDaysToDateString(dateStr, -(dayOfWeek - 1));
  const endDate = addDaysToDateString(startDate, 6);
  return { startDate, endDate };
}

export function enumerateDates(startDate: string, endDate: string): string[] {
  if (!isValidDateString(startDate) || !isValidDateString(endDate)) {
    throw new Error('Invalid date range');
  }
  if (startDate > endDate) {
    return [];
  }
  const result: string[] = [];
  let cursor = startDate;
  while (cursor <= endDate) {
    result.push(cursor);
    cursor = addDaysToDateString(cursor, 1);
  }
  return result;
}
