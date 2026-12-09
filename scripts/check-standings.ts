/**
 * `npm run check`: recompute the standings and skins from league data and
 * verify them. No league data lives in this repo, so it picks a source:
 *
 *   1. ALTSHOT_DATA_DIR=/path/to/private/data   (gitignored local CSV/JSON dir)
 *   2. NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY   (live database)
 *   3. neither: prints how to run it and exits 0.
 *
 * Generic invariants always run. League-specific expectations (season totals
 * for named teams, a reference standings CSV, ...) come from an optional JSON
 * file: ALTSHOT_CHECK_FILE, or <ALTSHOT_DATA_DIR>/expectations.json.
 * See scripts/README.md for the format.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { LeagueBundle } from "../src/lib/data/bundle";
import { selectFeaturedWeek } from "../src/lib/data/calendar";
import { computeSkinTally } from "../src/lib/data/compute-skins";
import { computeStandings } from "../src/lib/data/compute-standings";
import { fetchLeagueBundle, hasSupabaseEnv } from "../src/lib/data/fetch-bundle";
import { skinCountsAsWon, isSeasonPendingSkin, seasonEndDate } from "../src/lib/data/skin-status";
import { leagueToday } from "../src/lib/league-date";
import { parseCsv } from "./lib/csv";
import { loadBundleFromDir } from "./lib/csv-bundle";

type Expectations = {
  teamTotals?: Record<string, number>;
  teamWeekly?: Record<string, number[]>;
  absentFromStandings?: string[];
  presentOnBoard?: string[];
  skinTotals?: Record<string, number>;
  absentFromSkins?: string[];
  /** ISO date -> week number, or "playoff". */
  featuredWeek?: Record<string, number | "playoff">;
  /** Week number -> match counts on that card. */
  cards?: Record<string, { matches?: number; open?: number; par?: number }>;
  /** CSV (path relative to this file) with flight, rank, team, wk1.., season_computed. */
  referenceStandingsCsv?: string;
};

async function loadSource(): Promise<{ bundle: LeagueBundle; label: string; dir: string | null } | null> {
  const dir = process.env.ALTSHOT_DATA_DIR;
  if (dir) {
    return { bundle: loadBundleFromDir(path.resolve(dir)), label: `local files in ${dir}`, dir: path.resolve(dir) };
  }
  if (hasSupabaseEnv()) {
    return { bundle: await fetchLeagueBundle(), label: "Supabase", dir: null };
  }
  return null;
}

async function main() {
  const source = await loadSource();
  if (!source) {
    console.log(
      "check: skipped. No league data in this repo by design.\n" +
        "  Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to check the live database,\n" +
        "  or ALTSHOT_DATA_DIR=/path/to/private/csv-dir to check local files.",
    );
    return;
  }
  const { bundle } = source;
  console.log(`check: reading ${source.label}`);

  const board = computeStandings(bundle.flights, bundle.teams, bundle.weeks, bundle.matches);
  const rows = board.flatMap((flight) =>
    flight.rows.map((row) => ({ flight: flight.flightName, ...row })),
  );

  // Generic invariants.
  for (const flight of board) {
    for (const row of flight.rows) {
      const sum = Math.round(row.weeklyPoints.reduce((a, b) => a + b, 0) * 10) / 10;
      assert.equal(row.total, sum, `${row.teamName}: total ${row.total} != weekly sum ${sum}`);
      assert.equal(row.weeklyPoints.length, flight.weeks.length, `${row.teamName}: weeks`);
    }
    const sorted = [...flight.rows].sort((a, b) => a.rank - b.rank);
    for (let i = 1; i < sorted.length; i += 1) {
      assert.ok(sorted[i - 1].total >= sorted[i].total, `${flight.flightName} is ranked by total`);
    }
  }
  for (const team of bundle.teams.filter((t) => t.excludeFromStandings)) {
    assert.equal(
      rows.some((row) => row.teamId === team.id),
      false,
      `${team.name} is excluded from standings`,
    );
  }
  const today = leagueToday();
  const seasonEnd = seasonEndDate(bundle.weeks);
  const tally = computeSkinTally(bundle.teams, bundle.skins, { weeks: bundle.weeks, today });
  let wonAwarded = 0;
  let pendingAwarded = 0;
  for (const skin of bundle.skins) {
    const team = bundle.teams.find((item) => item.id === skin.winnerTeamId);
    if (!team || team.excludeFromSkins || skin.skinAwarded <= 0 || skin.status !== "won") continue;
    const week = bundle.weeks.find((item) => item.id === skin.weekId);
    if (isSeasonPendingSkin(skin, week, today, seasonEnd)) pendingAwarded += skin.skinAwarded;
    else if (skinCountsAsWon(skin, week, today, seasonEnd)) wonAwarded += skin.skinAwarded;
  }
  assert.equal(
    tally.reduce((sum, row) => sum + row.skins, 0),
    wonAwarded,
    "skin tally adds up to skins that count",
  );
  assert.equal(
    tally.reduce((sum, row) => sum + row.pending, 0),
    pendingAwarded,
    "pending skins are the week 1 St Andrews holes still held",
  );

  // League-specific expectations, if a file is provided.
  const expectFile =
    process.env.ALTSHOT_CHECK_FILE ??
    (source.dir && fs.existsSync(path.join(source.dir, "expectations.json"))
      ? path.join(source.dir, "expectations.json")
      : null);
  let expectedCount = 0;
  if (expectFile) {
    const expect = JSON.parse(fs.readFileSync(expectFile, "utf8")) as Expectations;
    const rowOf = (name: string) => {
      const row = rows.find((r) => r.teamName === name);
      assert.ok(row, `${name} is on the board`);
      return row;
    };
    for (const [name, total] of Object.entries(expect.teamTotals ?? {})) {
      assert.equal(rowOf(name).total, total, `${name} season total`);
      expectedCount += 1;
    }
    for (const [name, weekly] of Object.entries(expect.teamWeekly ?? {})) {
      assert.deepEqual(rowOf(name).weeklyPoints, weekly, `${name} weekly points`);
      expectedCount += 1;
    }
    for (const name of expect.presentOnBoard ?? []) rowOf(name);
    for (const name of expect.absentFromStandings ?? []) {
      assert.equal(rows.some((r) => r.teamName === name), false, `${name} stays off the board`);
    }
    for (const [name, skins] of Object.entries(expect.skinTotals ?? {})) {
      assert.equal(tally.find((r) => r.teamName === name)?.skins ?? -1, skins, `${name} skins`);
      expectedCount += 1;
    }
    for (const name of expect.absentFromSkins ?? []) {
      assert.equal(tally.some((r) => r.teamName === name), false, `${name} stays out of skins`);
    }
    for (const [date, want] of Object.entries(expect.featuredWeek ?? {})) {
      const week = selectFeaturedWeek(bundle.weeks, date);
      assert.equal(week.kind === "playoff" ? "playoff" : week.weekNumber, want, `featured week on ${date}`);
    }
    for (const [weekNumber, want] of Object.entries(expect.cards ?? {})) {
      const week = bundle.weeks.find((w) => String(w.weekNumber) === weekNumber);
      assert.ok(week, `week ${weekNumber} exists`);
      const card = bundle.matches.filter((m) => m.weekId === week.id);
      if (want.matches != null) assert.equal(card.length, want.matches, `week ${weekNumber} matches`);
      if (want.open != null) assert.equal(card.filter((m) => m.isOpen).length, want.open, `week ${weekNumber} open`);
      if (want.par != null) assert.equal(card.filter((m) => m.isParMatch).length, want.par, `week ${weekNumber} par`);
    }
    if (expect.referenceStandingsCsv) {
      const reference = parseCsv(
        fs.readFileSync(path.resolve(path.dirname(expectFile), expect.referenceStandingsCsv), "utf8"),
      );
      assert.equal(rows.length, reference.length, "row count matches the reference");
      for (const ref of reference) {
        const actual = rows.find((r) => r.teamName === ref.team);
        assert.ok(actual, `missing ${ref.team}`);
        assert.equal(actual.flight, `Flight ${ref.flight}`);
        assert.equal(actual.rank, Number(ref.rank), `${ref.team} rank`);
        assert.equal(actual.total, Number(ref.season_computed), `${ref.team} total`);
        const weekly = Object.keys(ref)
          .filter((key) => /^wk\d+$/.test(key))
          .sort((a, b) => Number(a.slice(2)) - Number(b.slice(2)))
          .map((key) => Number(ref[key]));
        assert.deepEqual(actual.weeklyPoints, weekly, `${ref.team} weeks`);
      }
      expectedCount += reference.length;
    }
  } else {
    console.log("check: no expectations file (set ALTSHOT_CHECK_FILE). Generic checks only.");
  }

  console.log(
    `check: ok. ${rows.length} teams on the board, ${bundle.matches.length} matches, ${bundle.skins.length} skin holes, ${expectedCount} named expectations.`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
