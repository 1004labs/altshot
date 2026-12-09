import type {
  Flight,
  FlightStandings,
  Match,
  StandingRow,
  Team,
  Week,
} from "./types";

const SCORED = new Set<Match["status"]>(["completed", "unfinished"]);

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Season points come from match rows only.
 * Win = 1, halved = 0.5, unfinished = 0, already stored on each side.
 * Teams flagged excludeFromStandings (unknown entries) are left off, and their matches
 * do not move anyone else's total. PAR stays, ghost and all, usually on 0.
 * Ties share a rank. Head-to-head is the league's tiebreaker and is not applied.
 */
export function computeStandings(
  flights: Flight[],
  teams: Team[],
  weeks: Week[],
  matches: Match[],
): FlightStandings[] {
  const excluded = new Set(
    teams.filter((team) => team.excludeFromStandings).map((team) => team.id),
  );

  const countedMatches = matches.filter((match) => {
    if (match.isOpen) return false;
    if (match.teamAId && excluded.has(match.teamAId)) return false;
    if (match.teamBId && excluded.has(match.teamBId)) return false;
    return true;
  });

  const playedWeeks = weeks
    .filter(
      (week) =>
        week.kind === "regular" &&
        week.weekNumber != null &&
        countedMatches.some(
          (match) => match.weekId === week.id && SCORED.has(match.status),
        ),
    )
    .sort((a, b) => (a.weekNumber ?? 0) - (b.weekNumber ?? 0));

  const weekColumns = playedWeeks.map((week) => ({
    weekNumber: week.weekNumber as number,
    date: week.date,
    label: `Wk${week.weekNumber}`,
  }));

  return [...flights]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((flight) => {
      const flightTeams = teams.filter(
        (team) => team.flightId === flight.id && !team.excludeFromStandings,
      );

      const rows: StandingRow[] = flightTeams.map((team) => {
        const weeklyPoints = playedWeeks.map((week) => {
          const points = countedMatches
            .filter((match) => match.weekId === week.id)
            .reduce((sum, match) => {
              if (match.teamAId === team.id) return sum + match.teamAPoints;
              if (match.teamBId === team.id) return sum + match.teamBPoints;
              return sum;
            }, 0);
          return round1(points);
        });
        const total = round1(weeklyPoints.reduce((sum, points) => sum + points, 0));
        return {
          teamId: team.id,
          teamName: team.name,
          isGhost: team.isGhost,
          weeklyPoints,
          total,
          rank: 0,
          tied: false,
        };
      });

      rows.sort(
        (a, b) => b.total - a.total || a.teamName.localeCompare(b.teamName),
      );

      const totalCounts = new Map<number, number>();
      for (const row of rows) {
        totalCounts.set(row.total, (totalCounts.get(row.total) ?? 0) + 1);
      }

      rows.forEach((row, index) => {
        if (index === 0 || row.total < rows[index - 1].total) {
          row.rank = index + 1;
        } else {
          row.rank = rows[index - 1].rank;
        }
        row.tied = (totalCounts.get(row.total) ?? 0) > 1;
      });

      return {
        flightId: flight.id,
        flightName: flight.name,
        sortOrder: flight.sortOrder,
        weeks: weekColumns,
        rows,
      };
    });
}
