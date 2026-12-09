import { leagueToday } from "../league-date";
import { isSeasonPendingSkin, seasonEndDate } from "./skin-status";
import type { Skin, SkinTallyRow, Team, Week } from "./types";

/**
 * Season skin counts. PAR and unknown entries are excluded from the tally.
 * Week 1 skins against St Andrews count as pending, not won, through the
 * last day of the season.
 */
export function computeSkinTally(
  teams: Team[],
  skins: Skin[],
  context?: { weeks?: Week[]; today?: string },
): SkinTallyRow[] {
  const eligible = teams.filter(
    (team) => !team.excludeFromSkins && !team.excludeFromStandings,
  );
  const weeks = context?.weeks ?? [];
  const weekById = new Map(weeks.map((week) => [week.id, week]));
  const today = context?.today ?? leagueToday();
  const seasonEnd = seasonEndDate(weeks);
  const won = new Map<string, number>();
  const pending = new Map<string, number>();
  for (const skin of skins) {
    if (!skin.winnerTeamId || skin.skinAwarded <= 0 || skin.status !== "won") continue;
    const held = isSeasonPendingSkin(skin, weekById.get(skin.weekId), today, seasonEnd);
    const bucket = held ? pending : won;
    bucket.set(skin.winnerTeamId, (bucket.get(skin.winnerTeamId) ?? 0) + skin.skinAwarded);
  }

  return eligible
    .map((team) => ({
      teamId: team.id,
      teamName: team.name,
      flightId: team.flightId,
      skins: won.get(team.id) ?? 0,
      pending: pending.get(team.id) ?? 0,
    }))
    .sort(
      (a, b) =>
        b.skins - a.skins || b.pending - a.pending || a.teamName.localeCompare(b.teamName),
    );
}
