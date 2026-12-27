export const DEFAULT_TIMEZONE = "Asia/Karachi";

export function getAppTimezone(): string {
  return (process.env.APP_TIMEZONE || DEFAULT_TIMEZONE).trim() || DEFAULT_TIMEZONE;
}

/**
 * Returns "YYYY-MM-DD" for the given Date in the target IANA timezone.
 */
export function getDateStringInTimezone(
  date: Date = new Date(),
  timeZone: string = getAppTimezone()
): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

/**
 * Returns timezone offset in minutes relative to UTC at a given instant.
 * Positive means ahead of UTC (e.g., Asia/Karachi = +300).
 */
export function getTimezoneOffsetMinutes(
  date: Date,
  timeZone: string = getAppTimezone()
): number {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const year = get("year");
  const month = get("month");
  const day = get("day");
  let hour = get("hour");
  if (hour === 24) hour = 0;
  const minute = get("minute");
  const second = get("second");

  const asUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  return Math.round((asUtc - date.getTime()) / 60_000);
}

/**
 * Converts a local date ("YYYY-MM-DD") and time ("HH:mm" or "h:mm AM/PM")
 * in the target timezone to a UTC Date instance.
 */
export function parseLocalDateTimeToUtc(
  dateStr: string,
  timeStr: string,
  timeZone: string = getAppTimezone()
): Date | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec((dateStr || "").trim());
  if (!dateMatch) return null;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);

  let hour = 0;
  let minute = 0;
  const cleanTime = (timeStr || "").trim();

  const amPmMatch = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)$/i.exec(cleanTime);
  const h24Match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(cleanTime);

  if (amPmMatch) {
    hour = Number(amPmMatch[1]);
    minute = Number(amPmMatch[2]);
    const period = amPmMatch[4].toUpperCase();
    if (hour === 12) hour = 0;
    if (period === "PM") hour += 12;
  } else if (h24Match) {
    hour = Number(h24Match[1]);
    minute = Number(h24Match[2]);
  } else {
    return null;
  }

  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;

  const approxUtc = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  const offsetMinutes = getTimezoneOffsetMinutes(approxUtc, timeZone);
  return new Date(approxUtc.getTime() - offsetMinutes * 60_000);
}

/**
 * Returns the calendar day difference (target - reference) in the target timezone.
 * e.g., target tomorrow => +1, target today => 0, target yesterday => -1.
 */
export function diffCalendarDaysInTimezone(
  targetDate: Date,
  referenceDate: Date = new Date(),
  timeZone: string = getAppTimezone()
): number {
  const targetStr = getDateStringInTimezone(targetDate, timeZone);
  const refStr = getDateStringInTimezone(referenceDate, timeZone);
  const [ty, tm, td] = targetStr.split("-").map(Number);
  const [ry, rm, rd] = refStr.split("-").map(Number);
  const targetDayUtc = Date.UTC(ty, tm - 1, td);
  const refDayUtc = Date.UTC(ry, rm - 1, rd);
  return Math.round((targetDayUtc - refDayUtc) / (24 * 60 * 60 * 1000));
}

/**
 * Human-friendly date display in target timezone, e.g. "27 Dec 2026".
 */
export function formatDateDisplay(
  date: Date | string,
  timeZone: string = getAppTimezone()
): string {
  const d = typeof date === "string" ? parseLocalDateTimeToUtc(date, "12:00", timeZone) ?? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return String(date);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

/**
 * Human-friendly date & time display in target timezone, e.g. "27 Dec 2026, 02:30 PM".
 */
export function formatDateTimeDisplay(
  date: Date,
  timeZone: string = getAppTimezone()
): string {
  if (Number.isNaN(date.getTime())) return String(date);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}
