/**
 * League clock is America/New_York.
 * ALTSHOT_TODAY=YYYY-MM-DD pins the date for a screenshot or a check.
 * Sync on purpose, so scripts and the cached page clock share one rule.
 */
export function leagueToday(now: Date = new Date()): string {
  const override = process.env.ALTSHOT_TODAY;
  if (override && /^\d{4}-\d{2}-\d{2}$/.test(override)) return override;

  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
