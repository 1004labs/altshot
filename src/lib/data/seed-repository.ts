import fs from "node:fs";
import path from "node:path";
import { computeSkinTally } from "./compute-skins";
import { computeStandings } from "./compute-standings";
import { parseCsv } from "./csv";
import type { LeagueRepository } from "./repository";
import type {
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

type LeagueFile = {
  slug: string;
  name: string;
  club: string;
  location: string;
  format: string;
  seasonName: string;
  adminName: string;
  adminRole: string;
  nineLabel: string;
  tiebreaker: string;
  bayCount: number;
  points: { win: number; halved: number; unfinished: number };
};

export type SeedBundle = {
  league: League;
  season: Season;
  flights: Flight[];
  teams: Team[];
  players: Player[];
  weeks: Week[];
  slots: Slot[];
  matches: Match[];
  skins: Skin[];
};

const dataDir = path.join(process.cwd(), "data");

let cached: SeedBundle | null = null;

export function getSeed(): SeedBundle {
  if (!cached) cached = loadSeed();
  return cached;
}

function readText(name: string): string {
  return fs.readFileSync(path.join(dataDir, name), "utf8");
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function requireTeam(teamsByName: Map<string, Team>, name: string, where: string): Team {
  const team = teamsByName.get(name);
  if (!team) {
    throw new Error(`Unknown team "${name}" in ${where}.`);
  }
  return team;
}

function marginOf(result: string): string | null {
  if (!result) return null;
  if (/halved/i.test(result)) return "halved";
  if (/awaiting/i.test(result)) return "awaiting";
  const found = result.match(/\bwins\s+(.+)$/i);
  if (found) return found[1].trim();
  return result;
}

function numberOrNull(value: string): number | null {
  if (!value) return null;
  const parsed = Number(value);
  if (Number.isNaN(parsed)) {
    throw new Error(`Expected a number, got "${value}".`);
  }
  return parsed;
}

function loadSeed(): SeedBundle {
  const leagueFile = JSON.parse(readText("league.json")) as LeagueFile;
  const league: League = {
    id: leagueFile.slug,
    slug: leagueFile.slug,
    name: leagueFile.name,
    club: leagueFile.club,
    location: leagueFile.location,
    format: leagueFile.format,
    nineLabel: leagueFile.nineLabel,
    tiebreaker: leagueFile.tiebreaker,
    bayCount: leagueFile.bayCount,
    points: leagueFile.points,
    adminName: leagueFile.adminName,
    adminRole: leagueFile.adminRole,
  };
  const season: Season = {
    id: `season-${slug(leagueFile.seasonName)}`,
    leagueId: league.id,
    name: leagueFile.seasonName,
  };

  const flights: Flight[] = [
    { id: "flight-1", seasonId: season.id, name: "Flight 1", sortOrder: 1 },
    { id: "flight-2", seasonId: season.id, name: "Flight 2", sortOrder: 2 },
  ];
  const flightByNumber = new Map(flights.map((flight) => [flight.name.replace("Flight ", ""), flight]));

  const teams: Team[] = [];
  const players: Player[] = [];
  for (const row of parseCsv(readText("teams.csv"))) {
    const isGhost = row.is_ghost === "yes";
    const flight = row.flight ? flightByNumber.get(row.flight) : undefined;
    if (row.flight && !flight) {
      throw new Error(`Team ${row.team} is in unknown flight ${row.flight}.`);
    }
    const team: Team = {
      id: `team-${slug(row.team)}`,
      seasonId: season.id,
      flightId: flight?.id ?? null,
      name: row.team,
      isGhost,
      excludeFromStandings: !flight,
      excludeFromSkins: isGhost || !flight,
      note: row.note || null,
      players: [],
    };
    for (const [index, name] of [row.player_1, row.player_2].entries()) {
      if (!name) continue;
      const player: Player = {
        id: `player-${slug(name)}`,
        leagueId: league.id,
        name,
        ghinIndex: null,
        email: null,
        isAdmin: false,
        teamId: team.id,
      };
      players.push(player);
      team.players.push({ id: player.id, name: player.name });
      if (index > 1) break;
    }
    teams.push(team);
  }

  const admin: Player = {
    id: `player-${slug(league.adminName)}`,
    leagueId: league.id,
    name: league.adminName,
    ghinIndex: null,
    email: null,
    isAdmin: true,
    teamId: null,
  };
  players.push(admin);

  const teamsByName = new Map(teams.map((team) => [team.name, team]));

  const weeks: Week[] = parseCsv(readText("weeks.csv")).map((row) => {
    const weekNumber = row.week_number ? Number(row.week_number) : null;
    const kind = row.kind === "playoff" ? "playoff" : "regular";
    return {
      id: kind === "playoff" ? "week-playoffs" : `week-${weekNumber}`,
      seasonId: season.id,
      weekNumber,
      kind,
      date: row.date,
      endDate: row.end_date || null,
      course: row.course || null,
      nine: row.nine || "back",
      parCourse: row.par_course,
      formatNote: row.format_note || null,
      scheduleNote: row.schedule_note || null,
    } satisfies Week;
  });
  const weeksByNumber = new Map(
    weeks
      .filter((week) => week.weekNumber != null)
      .map((week) => [week.weekNumber as number, week]),
  );

  const slots: Slot[] = [];
  const matches: Match[] = [];

  parseCsv(readText("matches.csv")).forEach((row, index) => {
    const weekNumber = Number(row.week);
    const week = weeksByNumber.get(weekNumber);
    if (!week) throw new Error(`Match row ${index + 1} has unknown week ${row.week}.`);
    if (row.course && week.course && row.course !== week.course) {
      throw new Error(
        `Week ${weekNumber} course mismatch: matches say "${row.course}", weeks.csv says "${week.course}".`,
      );
    }
    if (row.par_course && row.par_course !== week.parCourse) {
      throw new Error(
        `Week ${weekNumber} PAR course mismatch: "${row.par_course}" vs "${week.parCourse}".`,
      );
    }
    const teamA = requireTeam(teamsByName, row.team_a, `week ${weekNumber} match`);
    const teamB = requireTeam(teamsByName, row.team_b, `week ${weekNumber} match`);
    const winnerName = row.winner && row.winner !== "halved" ? row.winner : "";
    const winner = winnerName
      ? requireTeam(teamsByName, winnerName, `week ${weekNumber} winner`)
      : null;
    const status = row.status === "unfinished" ? "unfinished" : "completed";
    matches.push({
      id: `match-w${weekNumber}-${index + 1}`,
      weekId: week.id,
      slotId: null,
      teamAId: teamA.id,
      teamBId: teamB.id,
      isParMatch: row.round === "PAR course" || teamA.isGhost || teamB.isGhost,
      isOpen: false,
      resultText: row.result || null,
      margin: marginOf(row.result),
      winnerTeamId: winner?.id ?? null,
      teamAPoints: numberOrNull(row.team_a_points) ?? 0,
      teamBPoints: numberOrNull(row.team_b_points) ?? 0,
      status,
      teamAHandicap: null,
      teamBHandicap: null,
      handicapsOverridden: false,
      note: null,
      sortOrder: index,
    });
  });

  const week5 = weeksByNumber.get(5);
  if (!week5) throw new Error("Week 5 is missing from weeks.csv.");
  parseCsv(readText("week5-schedule.csv")).forEach((row, index) => {
    const isOpen = row.is_open === "yes";
    const slot: Slot = {
      id: `slot-week-5-${row.time.replace(":", "")}-${index + 1}`,
      weekId: week5.id,
      time: row.time,
      bay: row.bay || null,
      note: null,
    };
    slots.push(slot);
    const teamA = row.team_a
      ? requireTeam(teamsByName, row.team_a, "Dec 9 schedule")
      : null;
    const teamB = row.team_b
      ? requireTeam(teamsByName, row.team_b, "Dec 9 schedule")
      : null;
    matches.push({
      id: `match-w5-${index + 1}`,
      weekId: week5.id,
      slotId: slot.id,
      teamAId: teamA?.id ?? null,
      teamBId: teamB?.id ?? null,
      isParMatch: row.is_par_match === "yes" || Boolean(teamA?.isGhost || teamB?.isGhost),
      isOpen,
      resultText: null,
      margin: null,
      winnerTeamId: null,
      teamAPoints: 0,
      teamBPoints: 0,
      status: isOpen ? "open" : "scheduled",
      teamAHandicap: null,
      teamBHandicap: null,
      handicapsOverridden: false,
      note: row.note || null,
      sortOrder: 100 + index,
    });
  });

  const skins: Skin[] = parseCsv(readText("skins.csv")).map((row) => {
    const week = weeksByNumber.get(Number(row.week));
    if (!week) throw new Error(`Skin row has unknown week ${row.week}.`);
    const courseType = row.skins_course === "par" ? "par" : "regular";
    const status = row.hole_status;
    if (status !== "won" && status !== "tied" && status !== "awaiting") {
      throw new Error(`Bad skin status "${status}" on week ${row.week} hole ${row.hole}.`);
    }
    const winner = row.winner
      ? requireTeam(teamsByName, row.winner, `week ${row.week} skin`)
      : null;
    return {
      id: `skin-w${row.week}-${courseType}-${row.hole}`,
      weekId: week.id,
      courseType,
      course: row.course,
      hole: Number(row.hole),
      lowestNet: numberOrNull(row.lowest_net),
      winnerTeamId: winner?.id ?? null,
      skinAwarded: Number(row.skin_awarded || 0),
      payout: null,
      status,
    };
  });

  return { league, season, flights, teams, players, weeks, slots, matches, skins };
}

export const seedRepository: LeagueRepository = {
  async getLeague() {
    return getSeed().league;
  },
  async getSeason() {
    return getSeed().season;
  },
  async getFlights() {
    return getSeed().flights;
  },
  async getTeams() {
    return getSeed().teams;
  },
  async getPlayers() {
    return getSeed().players;
  },
  async getWeeks() {
    return getSeed().weeks;
  },
  async getSlots() {
    return getSeed().slots;
  },
  async getMatches() {
    return getSeed().matches;
  },
  async getSkins() {
    return getSeed().skins;
  },
  async getStandings() {
    const seed = getSeed();
    return computeStandings(seed.flights, seed.teams, seed.weeks, seed.matches);
  },
  async getSkinTally() {
    const seed = getSeed();
    return computeSkinTally(seed.teams, seed.skins);
  },
};
