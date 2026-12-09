/** Unit tests for the standings and skins math. Fixtures are made up on purpose. */
import assert from "node:assert/strict";
import { selectFeaturedWeek, weekPhase } from "../src/lib/data/calendar";
import { formatWeekSpan } from "../src/lib/data/format";
import { computeSkinTally } from "../src/lib/data/compute-skins";
import { seasonEndDate } from "../src/lib/data/skin-status";
import { computeStandings } from "../src/lib/data/compute-standings";
import { marginOf } from "../src/lib/data/margin";
import { publicText } from "../src/lib/data/public-text";
import { scoreMark } from "../src/lib/data/score-mark";
import type { Flight, Match, Skin, Team, Week } from "../src/lib/data/types";

const flight: Flight = { id: "f1", seasonId: "s", name: "Flight 1", sortOrder: 1 };

function team(id: string, name: string, extra: Partial<Team> = {}): Team {
  return {
    id,
    seasonId: "s",
    flightId: flight.id,
    name,
    isGhost: false,
    excludeFromStandings: false,
    excludeFromSkins: false,
    note: null,
    players: [
      { id: `${id}-1`, name: "Player 1" },
      { id: `${id}-2`, name: "Player 2" },
    ],
    ...extra,
  };
}

function week(n: number, date: string): Week {
  return {
    id: `w${n}`,
    seasonId: "s",
    weekNumber: n,
    kind: "regular",
    date,
    endDate: null,
    course: null,
    nine: "back",
    parCourse: "Course P",
    formatNote: null,
    scheduleNote: null,
  };
}

function match(
  id: string,
  weekId: string,
  a: Team,
  b: Team,
  aPts: number,
  bPts: number,
  status: Match["status"] = "completed",
): Match {
  return {
    id,
    weekId,
    slotId: null,
    teamAId: a.id,
    teamBId: b.id,
    isParMatch: false,
    isOpen: false,
    resultText: null,
    margin: null,
    winnerTeamId: aPts > bPts ? a.id : bPts > aPts ? b.id : null,
    teamAPoints: aPts,
    teamBPoints: bPts,
    status,
    teamAHandicap: null,
    teamBHandicap: null,
    handicapsOverridden: false,
    note: null,
    sortOrder: 0,
  };
}

const a = team("a", "Team A");
const b = team("b", "Team B");
const c = team("c", "Team C");
const unknown = team("x", "Team X", { flightId: null, excludeFromStandings: true, excludeFromSkins: true });
const weeks = [week(1, "2026-01-07"), week(2, "2026-01-14")];
const matches = [
  match("m1", "w1", a, b, 1, 0),
  match("m2", "w1", c, unknown, 1, 0),
  match("m3", "w2", a, c, 0.5, 0.5),
  match("m4", "w2", b, unknown, 0, 0, "unfinished"),
];

const [board] = computeStandings([flight], [a, b, c, unknown], weeks, matches);
const byName = (name: string) => board.rows.find((row) => row.teamName === name);

assert.equal(byName("Team A")?.total, 1.5);
assert.deepEqual(byName("Team A")?.weeklyPoints, [1, 0.5]);
assert.equal(byName("Team B")?.total, 0);
assert.equal(byName("Team X"), undefined, "excluded team stays off the board");
assert.equal(byName("Team A")?.rank, 1);
assert.equal(byName("Team C")?.rank, 2);
assert.equal(byName("Team C")?.total, 0.5, "matches against an excluded team do not count");

const skin = (hole: number, winner: Team | null, status: Skin["status"]): Skin => ({
  id: `s${hole}`,
  weekId: "w1",
  courseType: "regular",
  course: "Course R",
  hole,
  lowestNet: 3,
  winnerTeamId: winner?.id ?? null,
  skinAwarded: status === "won" ? 1 : 0,
  payout: null,
  status,
});
const tally = computeSkinTally(
  [a, b, c, unknown],
  [skin(10, a, "won"), skin(11, a, "won"), skin(12, null, "tied"), skin(13, b, "won")],
);
assert.equal(tally.find((row) => row.teamName === "Team A")?.skins, 2);
assert.equal(tally.find((row) => row.teamName === "Team A")?.pending, 0);
assert.equal(tally.find((row) => row.teamName === "Team B")?.skins, 1);
assert.equal(tally.some((row) => row.teamName === "Team X"), false);

const stAndrews = week(1, "2026-11-04");
stAndrews.parCourse = "St. Andrews Old Course";
const pendingSkin: Skin = {
  ...skin(10, a, "won"),
  course: "St. Andrews Old Course",
  courseType: "par",
  skinAwarded: 1,
};
const playoffEnd = week(8, "2027-01-13");
playoffEnd.kind = "playoff";
playoffEnd.weekNumber = null;
playoffEnd.endDate = "2027-01-14";
playoffEnd.id = "playoff";
const seasonWeeks = [stAndrews, playoffEnd];
assert.equal(seasonEndDate(seasonWeeks), "2027-01-14", "season ends on the last week's ends_on");
assert.equal(seasonEndDate([stAndrews]), "2026-11-04", "a blank ends_on falls back to the week date");
assert.equal(seasonEndDate([]), null);
const beforeSeasonEnd = computeSkinTally([a], [pendingSkin], {
  weeks: seasonWeeks,
  today: "2026-12-09",
});
assert.equal(beforeSeasonEnd[0]?.skins, 0, "St Andrews week 1 is not a win yet");
assert.equal(beforeSeasonEnd[0]?.pending, 1);
const afterCalendarYear = computeSkinTally([a], [pendingSkin], {
  weeks: seasonWeeks,
  today: "2027-01-01",
});
assert.equal(afterCalendarYear[0]?.skins, 0, "Dec 31 does not award the skin");
assert.equal(afterCalendarYear[0]?.pending, 1);
const lastDay = computeSkinTally([a], [pendingSkin], {
  weeks: seasonWeeks,
  today: "2027-01-14",
});
assert.equal(lastDay[0]?.pending, 1, "pending through the last day of the season");
const afterSeason = computeSkinTally([a], [pendingSkin], {
  weeks: seasonWeeks,
  today: "2027-01-15",
});
assert.equal(afterSeason[0]?.skins, 1, "the day after the season, the skin counts");
assert.equal(afterSeason[0]?.pending, 0);

assert.equal(scoreMark(3, 4), "birdie");
assert.equal(scoreMark(2, 4), "eagle");
assert.equal(scoreMark(4, 4), "par");
assert.equal(scoreMark(5, 4), "bogey");
assert.equal(scoreMark(6, 4), "double");
assert.equal(scoreMark(3, null), "plain");
assert.equal(publicText("Rainey"), "RC");
assert.equal(publicText("Ask Rainey at the shop"), "Ask RC at the shop");

assert.equal(formatWeekSpan("2027-01-13", "2027-01-14"), "Wed, Jan 13");
assert.equal(formatWeekSpan("2026-11-04", null), "Wed, Nov 4");

const playoff = week(8, "2027-01-13");
playoff.kind = "playoff";
playoff.weekNumber = null;
playoff.endDate = "2027-01-14";
assert.equal(formatWeekSpan(playoff.date, playoff.endDate), "Wed, Jan 13");
assert.equal(weekPhase(playoff, "2027-01-14"), "past", "Thursday is not a league day");
assert.equal(weekPhase(playoff, "2027-01-13"), "today");
assert.equal(selectFeaturedWeek([playoff], "2027-01-14").date, "2027-01-13");

assert.equal(selectFeaturedWeek(weeks, "2026-01-07").weekNumber, 1);
assert.equal(selectFeaturedWeek(weeks, "2026-01-08").weekNumber, 2);
assert.equal(selectFeaturedWeek(weeks, "2030-01-01").weekNumber, 2, "after the season: last week");

assert.equal(marginOf("Team A wins 3 & 1"), "3 & 1");
assert.equal(marginOf("Match halved"), "halved");
assert.equal(marginOf("Awaiting scores"), "awaiting");
assert.equal(marginOf(null), null);

console.log("test: ok");
