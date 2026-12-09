import "server-only";
import type { LeagueRepository } from "./repository";
import { seedRepository } from "./seed-repository";

/**
 * The only data import pages should use.
 *
 * Slice 1 reads the CSV/JSON seed in /data.
 * Slice 2 swaps `seedRepository` for a Supabase implementation of
 * `LeagueRepository` (schema: supabase/migrations/0001_init.sql).
 * Keep these method signatures and the pages can stay put.
 */
export const data: LeagueRepository = seedRepository;

export type { LeagueRepository } from "./repository";
export type {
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
