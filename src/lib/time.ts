/**
 * All event times are entered and shown in Bratislava time, stored as UTC (timestamptz).
 */
export const APP_TZ = "Europe/Bratislava";

/** Said next to event times, for people joining from other time zones (CET in winter, CEST in summer). */
export const TZ_LABEL = "bratislavský čas (CET/CEST)";

function partsIn(date: Date, tz: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value);
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour"), min: get("minute"), s: get("second") };
}

function offsetMs(date: Date, tz: string) {
  const p = partsIn(date, tz);
  const asUtc = Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** Parses an `<input type="datetime-local">` value ("2027-03-16T18:00") as Bratislava time. */
export function parseLocalDateTime(value: string, tz = APP_TZ): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const first = offsetMs(new Date(guess), tz);
  let ts = guess - first;
  const second = offsetMs(new Date(ts), tz);
  if (second !== first) ts = guess - second; // DST boundary
  return new Date(ts);
}

/** Formats a date as an `<input type="datetime-local">` value in Bratislava time. */
export function toLocalInputValue(date: Date | null | undefined, tz = APP_TZ): string {
  if (!date) return "";
  const p = partsIn(date, tz);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.y}-${pad(p.m)}-${pad(p.d)}T${pad(p.h)}:${pad(p.min)}`;
}

export function formatDateTime(date: Date | null | undefined): string {
  if (!date) return "–";
  return new Intl.DateTimeFormat("sk-SK", { timeZone: APP_TZ, dateStyle: "medium", timeStyle: "short" }).format(date);
}

/** "16:00" in Bratislava time. */
export function formatTime(date: Date | null | undefined): string {
  if (!date) return "–";
  return new Intl.DateTimeFormat("sk-SK", { timeZone: APP_TZ, hour: "2-digit", minute: "2-digit" }).format(date);
}

/** "So 16:00": short weekday + time, as used in agenda and announcement rows. */
export function formatWeekdayTime(date: Date | null | undefined): string {
  if (!date) return "–";
  const day = new Intl.DateTimeFormat("sk-SK", { timeZone: APP_TZ, weekday: "short" }).format(date);
  return `${day.charAt(0).toUpperCase()}${day.slice(1).replace(".", "")} ${formatTime(date)}`;
}

/** Calendar day key (YYYY-MM-DD) in Bratislava time, for "same day" comparisons. */
export function dayKey(date: Date): string {
  return toLocalInputValue(date).slice(0, 10);
}

export function formatDate(date: Date | null | undefined): string {
  if (!date) return "–";
  return new Intl.DateTimeFormat("sk-SK", { timeZone: APP_TZ, dateStyle: "medium" }).format(date);
}
