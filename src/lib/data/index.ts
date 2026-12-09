import { cacheLife } from "next/cache";
import { repositoryFromBundle, type LeagueBundle } from "./bundle";
import { fetchLeagueBundle, hasSupabaseEnv } from "./fetch-bundle";
import type { LeagueRepository } from "./repository";

/**
 * One cached read of the whole season from Supabase, refreshed about every
 * 60 seconds (stale-while-revalidate), so pages stay static-fast.
 * Rows are small: a season is a few hundred rows.
 */
async function loadBundle(): Promise<LeagueBundle> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 60, expire: 60 * 60 });
  return fetchLeagueBundle();
}

/** True when NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are both set. */
export function isLeagueConnected(): boolean {
  return hasSupabaseEnv();
}

/**
 * The only data import pages should use.
 * Check `isLeagueConnected()` first (every page does); with no env vars
 * these reads throw NotConnectedError.
 */
export const data: LeagueRepository = repositoryFromBundle(loadBundle);

export { NotConnectedError } from "./fetch-bundle";
export type { LeagueRepository } from "./repository";
export type {
  Course,
  CourseHole,
  CourseType,
  Flight,
  FlightStandings,
  League,
  Match,
  MatchStatus,
  Player,
  Season,
  Skin,
  SkinStatus,
  SkinTallyRow,
  Slot,
  StandingRow,
  StandingWeek,
  Team,
  Week,
  WeekKind,
} from "./types";
