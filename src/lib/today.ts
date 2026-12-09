import { cacheLife } from "next/cache";
import { leagueToday } from "./league-date";

/**
 * League clock is America/New_York.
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
  return leagueToday();
}
