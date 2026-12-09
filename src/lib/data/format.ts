export function formatWeekPoints(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  if (rounded === 0.5) return "½";
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(1);
}

export function formatNet(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function formatYards(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

export function formatTotal(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function formatShortDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatLongDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatMonthDay(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatWeekday(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    timeZone: "UTC",
  }).format(date);
}

/** Wednesday is the only league day. Thursday end dates stay in the database. */
export function isWednesday(iso: string): boolean {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return false;
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay() === 3;
}

/**
 * The day the league actually uses. A non-Wednesday end (the playoff Thursday)
 * is ignored. The row is still in the database.
 */
export function leagueDayEnd(date: string, endDate: string | null): string {
  if (endDate && endDate !== date && isWednesday(endDate)) return endDate;
  return date;
}

export function formatWeekSpan(date: string, endDate: string | null): string {
  const end = leagueDayEnd(date, endDate);
  if (end === date) return formatShortDate(date);
  return `${formatShortDate(date)} – ${formatShortDate(end)}`;
}

export function formatTeeTime(time: string): { clock: string; meridiem: string } {
  const [hourPart, minutePart] = time.split(":");
  const hour = Number(hourPart);
  const minute = Number(minutePart);
  const meridiem = hour >= 12 ? "PM" : "AM";
  const twelve = hour % 12 || 12;
  return {
    clock: `${twelve}:${String(minute).padStart(2, "0")}`,
    meridiem,
  };
}
