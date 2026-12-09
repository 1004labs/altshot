/** Domain types shared by the seed loader and, later, Supabase. */

export type MatchStatus = "scheduled" | "completed" | "unfinished" | "open";

export type SkinStatus = "won" | "tied" | "awaiting";

export type CourseType = "regular" | "par";

export type WeekKind = "regular" | "playoff";

export type League = {
  id: string;
  slug: string;
  name: string;
  club: string;
  location: string;
  format: string;
  nineLabel: string;
  tiebreaker: string;
  bayCount: number;
  points: { win: number; halved: number; unfinished: number };
  adminName: string;
  adminRole: string;
};

export type Season = {
  id: string;
  leagueId: string;
  name: string;
};

export type Flight = {
  id: string;
  seasonId: string;
  name: string;
  sortOrder: number;
};

export type RosterPlayer = {
  id: string;
  name: string;
};

export type Team = {
  id: string;
  seasonId: string;
  flightId: string | null;
  name: string;
  isGhost: boolean;
  excludeFromStandings: boolean;
  excludeFromSkins: boolean;
  note: string | null;
  players: RosterPlayer[];
};

export type Player = {
  id: string;
  leagueId: string;
  name: string;
  ghinIndex: number | null;
  email: string | null;
  isAdmin: boolean;
  /** Current team, when the player is on exactly one. Admins may have none. */
  teamId: string | null;
};

export type Week = {
  id: string;
  seasonId: string;
  weekNumber: number | null;
  kind: WeekKind;
  date: string;
  endDate: string | null;
  course: string | null;
  nine: string;
  parCourse: string;
  formatNote: string | null;
  scheduleNote: string | null;
};

export type Slot = {
  id: string;
  weekId: string;
  /** 24-hour HH:MM. */
  time: string;
  bay: string | null;
  note: string | null;
};

export type Match = {
  id: string;
  weekId: string;
  slotId: string | null;
  teamAId: string | null;
  teamBId: string | null;
  isParMatch: boolean;
  isOpen: boolean;
  resultText: string | null;
  /** Short margin: "4 & 3", "2 up", "halved", "awaiting". */
  margin: string | null;
  winnerTeamId: string | null;
  teamAPoints: number;
  teamBPoints: number;
  status: MatchStatus;
  teamAHandicap: number | null;
  teamBHandicap: number | null;
  handicapsOverridden: boolean;
  note: string | null;
  sortOrder: number;
};

export type Skin = {
  id: string;
  weekId: string;
  courseType: CourseType;
  course: string;
  hole: number;
  lowestNet: number | null;
  winnerTeamId: string | null;
  skinAwarded: number;
  /** Dollars are not in the seed. Left unset until someone posts them. */
  payout: number | null;
  status: SkinStatus;
};

export type StandingWeek = {
  weekNumber: number;
  date: string;
  label: string;
};

export type StandingRow = {
  teamId: string;
  teamName: string;
  isGhost: boolean;
  weeklyPoints: number[];
  total: number;
  rank: number;
  tied: boolean;
};

export type FlightStandings = {
  flightId: string;
  flightName: string;
  sortOrder: number;
  weeks: StandingWeek[];
  rows: StandingRow[];
};

export type SkinTallyRow = {
  teamId: string;
  teamName: string;
  flightId: string | null;
  skins: number;
};
