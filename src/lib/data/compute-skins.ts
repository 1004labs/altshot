import type { Skin, SkinTallyRow, Team } from "./types";

/** Season skin counts. PAR and unknown entries are excluded from the tally. */
export function computeSkinTally(teams: Team[], skins: Skin[]): SkinTallyRow[] {
  const eligible = teams.filter(
    (team) => !team.excludeFromSkins && !team.excludeFromStandings,
  );
  const counts = new Map<string, number>();
  for (const skin of skins) {
    if (skin.status !== "won" || !skin.winnerTeamId || skin.skinAwarded <= 0) {
      continue;
    }
    counts.set(
      skin.winnerTeamId,
      (counts.get(skin.winnerTeamId) ?? 0) + skin.skinAwarded,
    );
  }

  return eligible
    .map((team) => ({
      teamId: team.id,
      teamName: team.name,
      flightId: team.flightId,
      skins: counts.get(team.id) ?? 0,
    }))
    .sort((a, b) => b.skins - a.skins || a.teamName.localeCompare(b.teamName));
}
