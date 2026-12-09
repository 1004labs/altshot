import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { selectFeaturedWeek } from "../src/lib/data/calendar";
import { computeSkinTally } from "../src/lib/data/compute-skins";
import { computeStandings } from "../src/lib/data/compute-standings";
import { parseCsv } from "../src/lib/data/csv";
import { getSeed } from "../src/lib/data/seed-repository";

const seed = getSeed();
const board = computeStandings(seed.flights, seed.teams, seed.weeks, seed.matches);
const rows = board.flatMap((flight) =>
  flight.rows.map((row) => ({ flight: flight.flightName, ...row })),
);

const cd = rows.find((row) => row.teamName === "Team F");
assert.ok(cd, "Team F is on the board");
assert.equal(cd.total, 1.5, `Team F season total is ${cd.total}, expected 1.5`);
assert.deepEqual(cd.weeklyPoints, [1, 0, 0, 0.5]);

assert.equal(
  rows.some((row) => row.teamName === "Team N"),
  false,
  "Team N stays off the standings",
);
const par = rows.find((row) => row.teamName === "PAR");
assert.ok(par, "PAR stays on the Flight 1 board");
assert.equal(par.flight, "Flight 1");
assert.equal(par.total, 0);

const reference = parseCsv(
  fs.readFileSync(path.join(process.cwd(), "data/reference/standings_computed.csv"), "utf8"),
);
assert.equal(rows.length, reference.length, "row count matches the computed reference");

for (const expected of reference) {
  const actual = rows.find((row) => row.teamName === expected.team);
  assert.ok(actual, `missing ${expected.team}`);
  assert.equal(actual.flight, `Flight ${expected.flight}`);
  assert.equal(actual.rank, Number(expected.rank), `${expected.team} rank`);
  assert.equal(actual.total, Number(expected.season_computed), `${expected.team} total`);
  assert.deepEqual(
    actual.weeklyPoints,
    [expected.wk1, expected.wk2, expected.wk3, expected.wk4].map(Number),
    `${expected.team} weeks`,
  );
  const sameTotal = rows.filter(
    (row) => row.flight === actual.flight && row.total === actual.total,
  );
  assert.equal(actual.tied, sameTotal.length > 1, `${expected.team} tied flag`);
}

assert.deepEqual(
  board[0].weeks.map((week) => week.label),
  ["Wk1", "Wk2", "Wk3", "Wk4"],
);

const tally = computeSkinTally(seed.teams, seed.skins);
const skinsOf = (name: string) => tally.find((row) => row.teamName === name)?.skins ?? -1;
assert.equal(skinsOf("Team F"), 9);
assert.equal(skinsOf("Team J"), 5);
assert.equal(
  tally.some((row) => row.teamName === "PAR" || row.teamName === "Team N"),
  false,
);
const awarded = seed.skins.reduce((sum, skin) => sum + skin.skinAwarded, 0);
const tallied = tally.reduce((sum, row) => sum + row.skins, 0);
assert.equal(tallied, awarded);

const byDate = (iso: string) => selectFeaturedWeek(seed.weeks, iso);
assert.equal(byDate("2026-12-09").weekNumber, 5);
assert.equal(byDate("2026-12-10").weekNumber, 6);
assert.equal(byDate("2026-11-04").weekNumber, 1);
assert.equal(byDate("2027-01-14").kind, "playoff");
assert.equal(byDate("2027-02-01").kind, "playoff");

const dec9 = seed.matches.filter((match) => match.weekId === "week-5");
assert.equal(dec9.length, 8);
assert.equal(dec9.filter((match) => match.isOpen).length, 1);
assert.equal(dec9.filter((match) => match.isParMatch).length, 1);

console.log("Team F season total: 1.5");
console.log(
  rows
    .map(
      (row) =>
        `${row.flight}  ${row.rank}  ${row.teamName.padEnd(20)} ${row.weeklyPoints.join("  ")}  = ${row.total}${row.tied ? "  tied" : ""}`,
    )
    .join("\n"),
);
