import { getLeagueToday } from "../today";
import { computeSkinTally } from "./compute-skins";
import { computeStandings } from "./compute-standings";
import type { LeagueRepository } from "./repository";
import type {
  Course,
  Flight,
  League,
  Match,
  Player,
  Season,
  Skin,
  Slot,
  Team,
  Week,
} from "./types";

/** Everything the board needs for one season, as plain serializable data. */
export type LeagueBundle = {
  league: League;
  season: Season;
  flights: Flight[];
  teams: Team[];
  players: Player[];
  weeks: Week[];
  slots: Slot[];
  matches: Match[];
  skins: Skin[];
  /** Empty when the courses table is missing or has no rows. */
  courses: Course[];
};

/** Wraps a bundle loader in the repository the pages use. Standings are computed here. */
export function repositoryFromBundle(load: () => Promise<LeagueBundle>): LeagueRepository {
  return {
    async getLeague() {
      return (await load()).league;
    },
    async getSeason() {
      return (await load()).season;
    },
    async getFlights() {
      return (await load()).flights;
    },
    async getTeams() {
      return (await load()).teams;
    },
    async getPlayers() {
      return (await load()).players;
    },
    async getWeeks() {
      return (await load()).weeks;
    },
    async getSlots() {
      return (await load()).slots;
    },
    async getMatches() {
      return (await load()).matches;
    },
    async getSkins() {
      return (await load()).skins;
    },
    async getCourses() {
      return (await load()).courses;
    },
    async getStandings() {
      const bundle = await load();
      return computeStandings(bundle.flights, bundle.teams, bundle.weeks, bundle.matches);
    },
    async getSkinTally() {
      const bundle = await load();
      const today = await getLeagueToday();
      return computeSkinTally(bundle.teams, bundle.skins, {
        weeks: bundle.weeks,
        today,
      });
    },
  };
}
