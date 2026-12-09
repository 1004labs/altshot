import { cacheLife } from "next/cache";

/**
 * League clock is Club Walden's, America/New_York.
 * Cached for an hour so the featured week rolls forward without a redeploy.
 * ALTSHOT_TODAY=YYYY-MM-DD pins the date for a screenshot or a check.
 */
export async function getLeagueToday(): Promise<string> {
  "use cache";
  cacheLife({
    stale: 60 * 60,
    revalidate: 60 * 60,
    expire: 60 * 60 * 24,
  });

  const override = process.env.ALTSHOT_TODAY;
  if (override && /^\d{4}-\d{2}-\d{2}$/.test(override)) return override;

  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
