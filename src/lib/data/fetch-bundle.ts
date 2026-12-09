import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { LeagueBundle } from "./bundle";
import { marginOf } from "./margin";
import type {
  CourseType,
  Flight,
  League,
  Match,
  MatchStatus,
  Player,
  Season,
  Skin,
  SkinStatus,
  Slot,
  Team,
  Week,
  WeekKind,
} from "./types";

/**
 * Plain Supabase reads, no Next.js APIs, so the app and `npm run check` share them.
 * Only public (anon) data is requested. See supabase/migrations.
 */

export const SUPABASE_URL_ENV = "NEXT_PUBLIC_SUPABASE_URL";
export const SUPABASE_ANON_KEY_ENV = "NEXT_PUBLIC_SUPABASE_ANON_KEY";

export function hasSupabaseEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

export function createLeagueClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new NotConnectedError();
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export class NotConnectedError extends Error {
  constructor() {
    super(
      `League data is not connected. Set ${SUPABASE_URL_ENV} and ${SUPABASE_ANON_KEY_ENV}.`,
    );
    this.name = "NotConnectedError";
  }
}

type Row = Record<string, unknown>;

const PAGE = 1000;

type Filter = { column: string; eq?: string; in?: string[] };

async function selectAll(
  client: SupabaseClient,
  table: string,
  columns: string,
  filter?: Filter,
  order: string = "id",
): Promise<Row[]> {
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE) {
    const base = client.from(table).select(columns);
    const filtered = !filter
      ? base
      : filter.in
        ? base.in(filter.column, filter.in)
        : base.eq(filter.column, filter.eq ?? "");
    const { data, error } = await filtered.order(order).range(from, from + PAGE - 1);
    if (error) throw new Error(`Supabase read of ${table} failed: ${error.message}`);
    const page = (data ?? []) as unknown as Row[];
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

const str = (value: unknown): string => (value == null ? "" : String(value));
const strOrNull = (value: unknown): string | null => (value == null ? null : String(value));
const num = (value: unknown): number => Number(value);
const numOrNull = (value: unknown): number | null => (value == null ? null : Number(value));

/** Postgres `time` comes back as HH:MM:SS. The UI wants HH:MM. */
const hhmm = (value: unknown): string => str(value).slice(0, 5);

export async function fetchLeagueBundle(
  client: SupabaseClient = createLeagueClient(),
): Promise<LeagueBundle> {
  const leagueRows = await selectAll(client, "leagues", "*", undefined, "created_at");
  const leagueRow = leagueRows[0];
  if (!leagueRow) throw new Error("No league found in the database.");
  const leagueId = str(leagueRow.id);

  const seasonRows = await selectAll(
    client,
    "seasons",
    "*",
    { column: "league_id", eq: leagueId },
    "starts_on",
  );
  // Newest season wins: starts_on ascending from the DB, so take the last.
  const seasonRow = seasonRows.at(-1);
  if (!seasonRow) throw new Error("The league has no season yet.");
  const seasonId = str(seasonRow.id);

  const [flightRows, teamRows, weekRows, playerRows] = await Promise.all([
    selectAll(client, "flights", "*", { column: "season_id", eq: seasonId }, "sort_order"),
    selectAll(client, "teams", "*", { column: "season_id", eq: seasonId }, "name"),
    selectAll(client, "weeks", "*", { column: "season_id", eq: seasonId }, "played_on"),
    // Column list matches what anon may read. No email, no GHIN.
    selectAll(client, "players", "id, league_id, name, is_admin", {
      column: "league_id",
      eq: leagueId,
    }),
  ]);
  const weekIds = weekRows.map((row) => str(row.id));
  const teamIds = teamRows.map((row) => str(row.id));

  const [slotRows, matchRows, skinRows, rosterRows] = await Promise.all([
    selectAll(client, "slots", "*", { column: "week_id", in: weekIds }),
    selectAll(client, "matches", "*", { column: "week_id", in: weekIds }, "sort_order"),
    selectAll(client, "skins", "*", { column: "week_id", in: weekIds }),
    selectAll(client, "team_players", "*", { column: "team_id", in: teamIds }, "team_id"),
  ]);

  const playerById = new Map(playerRows.map((row) => [str(row.id), row]));
  const adminRow = playerRows.find((row) => row.is_admin === true);

  const league: League = {
    id: leagueId,
    slug: str(leagueRow.slug),
    name: str(leagueRow.name),
    club: str(leagueRow.club),
    location: str(leagueRow.location),
    format: str(leagueRow.format),
    nineLabel: str(leagueRow.nine_label),
    tiebreaker: str(leagueRow.tiebreaker),
    bayCount: num(leagueRow.bay_count),
    points: {
      win: num(leagueRow.points_win),
      halved: num(leagueRow.points_halved),
      unfinished: num(leagueRow.points_unfinished),
    },
    adminName: adminRow ? str(adminRow.name) : "",
    adminRole: str(leagueRow.admin_role),
  };

  const season: Season = { id: seasonId, leagueId, name: str(seasonRow.name) };

  const flights: Flight[] = flightRows.map((row) => ({
    id: str(row.id),
    seasonId,
    name: str(row.name),
    sortOrder: num(row.sort_order),
  }));

  const teamOfPlayer = new Map<string, string>();
  const rosterByTeam = new Map<string, { id: string; name: string; order: number }[]>();
  for (const row of rosterRows) {
    const player = playerById.get(str(row.player_id));
    if (!player) continue;
    const teamId = str(row.team_id);
    teamOfPlayer.set(str(row.player_id), teamId);
    const list = rosterByTeam.get(teamId) ?? [];
    list.push({ id: str(player.id), name: str(player.name), order: num(row.sort_order) });
    rosterByTeam.set(teamId, list);
  }

  const teams: Team[] = teamRows.map((row) => ({
    id: str(row.id),
    seasonId,
    flightId: strOrNull(row.flight_id),
    name: str(row.name),
    isGhost: row.is_ghost === true,
    excludeFromStandings: row.exclude_from_standings === true,
    excludeFromSkins: row.exclude_from_skins === true,
    note: strOrNull(row.note),
    players: (rosterByTeam.get(str(row.id)) ?? [])
      .sort((a, b) => a.order - b.order)
      .map(({ id, name }) => ({ id, name })),
  }));

  const players: Player[] = playerRows.map((row) => ({
    id: str(row.id),
    leagueId,
    name: str(row.name),
    ghinIndex: null,
    email: null,
    isAdmin: row.is_admin === true,
    teamId: teamOfPlayer.get(str(row.id)) ?? null,
  }));

  const weeks: Week[] = weekRows.map((row) => ({
    id: str(row.id),
    seasonId,
    weekNumber: numOrNull(row.week_number),
    kind: (row.kind === "playoff" ? "playoff" : "regular") satisfies WeekKind,
    date: str(row.played_on),
    endDate: strOrNull(row.ends_on),
    course: strOrNull(row.course),
    nine: str(row.nine) || "back",
    parCourse: str(row.par_course),
    formatNote: strOrNull(row.format_note),
    scheduleNote: strOrNull(row.schedule_note),
  }));

  const slots: Slot[] = slotRows
    .map((row) => ({
      id: str(row.id),
      weekId: str(row.week_id),
      time: hhmm(row.tee_time),
      bay: strOrNull(row.bay),
      note: strOrNull(row.note),
    }))
    .sort((a, b) => a.time.localeCompare(b.time) || a.id.localeCompare(b.id));

  const matches: Match[] = matchRows.map((row) => ({
    id: str(row.id),
    weekId: str(row.week_id),
    slotId: strOrNull(row.slot_id),
    teamAId: strOrNull(row.team_a_id),
    teamBId: strOrNull(row.team_b_id),
    isParMatch: row.is_par_match === true,
    isOpen: row.is_open === true,
    resultText: strOrNull(row.result_text),
    margin: marginOf(strOrNull(row.result_text)),
    winnerTeamId: strOrNull(row.winner_team_id),
    teamAPoints: num(row.team_a_points),
    teamBPoints: num(row.team_b_points),
    status: str(row.status) as MatchStatus,
    teamAHandicap: numOrNull(row.team_a_handicap),
    teamBHandicap: numOrNull(row.team_b_handicap),
    handicapsOverridden: row.handicaps_overridden === true,
    note: strOrNull(row.note),
    sortOrder: num(row.sort_order),
  }));

  const skins: Skin[] = skinRows
    .map((row) => ({
      id: str(row.id),
      weekId: str(row.week_id),
      courseType: str(row.course_type) as CourseType,
      course: str(row.course),
      hole: num(row.hole),
      lowestNet: numOrNull(row.lowest_net),
      winnerTeamId: strOrNull(row.winner_team_id),
      skinAwarded: num(row.skin_awarded),
      payout: numOrNull(row.payout),
      status: str(row.status) as SkinStatus,
    }))
    .sort((a, b) => a.hole - b.hole);

  return { league, season, flights, teams, players, weeks, slots, matches, skins };
}
