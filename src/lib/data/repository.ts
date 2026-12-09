import type {
  Flight,
  FlightStandings,
  League,
  Match,
  Player,
  Season,
  Skin,
  SkinTallyRow,
  Slot,
  Team,
  Week,
} from "./types";

/**
 * Everything the UI is allowed to ask for.
 * Slice 2 implements this against Supabase and leaves the pages alone.
 */
export interface LeagueRepository {
  getLeague(): Promise<League>;
  getSeason(): Promise<Season>;
  getFlights(): Promise<Flight[]>;
  getTeams(): Promise<Team[]>;
  getPlayers(): Promise<Player[]>;
  getWeeks(): Promise<Week[]>;
  getSlots(): Promise<Slot[]>;
  getMatches(): Promise<Match[]>;
  getSkins(): Promise<Skin[]>;
  getStandings(): Promise<FlightStandings[]>;
  getSkinTally(): Promise<SkinTallyRow[]>;
}
