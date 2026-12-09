import type { Match, Team } from "./types";

export type TeamSummary = {
  wins: number;
  losses: number;
  halves: number;
  points: number;
};

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Record and points the way the board counts them.
 * Matches against an unknown entry stay off a real team's total.
 */
export function summarizeTeam(team: Team, teams: Team[], matches: Match[]): TeamSummary {
  const excluded = new Set(
    teams.filter((item) => item.excludeFromStandings).map((item) => item.id),
  );
  let wins = 0;
  let losses = 0;
  let halves = 0;
  let points = 0;

  for (const match of matches) {
    if (match.isOpen) continue;
    const isA = match.teamAId === team.id;
    const isB = match.teamBId === team.id;
    if (!isA && !isB) continue;
    const opponentId = isA ? match.teamBId : match.teamAId;
    if (!team.excludeFromStandings && opponentId && excluded.has(opponentId)) continue;
    if (match.status !== "completed" && match.status !== "unfinished") continue;
    const mine = isA ? match.teamAPoints : match.teamBPoints;
    const theirs = isA ? match.teamBPoints : match.teamAPoints;
    points += mine;
    if (match.status !== "completed") continue;
    if (mine > theirs) wins += 1;
    else if (mine < theirs) losses += 1;
    else halves += 1;
  }

  return { wins, losses, halves, points: round1(points) };
}
