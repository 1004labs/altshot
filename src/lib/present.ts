import type { Flight, Match, MatchStatus, Slot, Team } from "./data/types";

export type Side = {
  /** Set when this side is a team we can open. */
  id: string | null;
  name: string;
  flightId: string | null;
  isGhost: boolean;
  excluded: boolean;
};

export type PresentedMatch = {
  id: string;
  slotId: string | null;
  time: string | null;
  bay: string | null;
  /** "Flight 1" or "Flight 2". Null for an open bay. */
  flightTag: string | null;
  flightName: string | null;
  sideA: Side | null;
  sideB: Side | null;
  isParMatch: boolean;
  isOpen: boolean;
  margin: string | null;
  winner: "a" | "b" | "halved" | null;
  status: MatchStatus;
  note: string | null;
  sortOrder: number;
};

export function flightMark(name: string): string {
  const number = name.match(/(\d+)\s*$/);
  return number ? `Flight ${number[1]}` : name;
}

/** Card fill and border. Flight 1 leans warm, Flight 2 leans green, both still olive. */
export function flightSurface(tag: string | null, isPar: boolean): string {
  if (tag === "Flight 1") return isPar ? "border-gold/70 bg-[#4a4032]" : "border-[#7a6848] bg-[#4a4032]";
  if (tag === "Flight 2") return isPar ? "border-gold/70 bg-[#323c36]" : "border-[#5a6b5e] bg-[#323c36]";
  return isPar ? "border-gold/70 bg-olive-deep" : "border-line bg-raised";
}

export function presentWeekMatches(
  matches: Match[],
  teams: Team[],
  slots: Slot[],
  weekId: string,
  flights: Flight[] = [],
): PresentedMatch[] {
  const teamById = new Map(teams.map((team) => [team.id, team]));
  const slotById = new Map(slots.map((slot) => [slot.id, slot]));

  return matches
    .filter((match) => match.weekId === weekId)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((match) => {
      const slot = match.slotId ? slotById.get(match.slotId) : undefined;
      const side = (id: string | null): Side | null => {
        if (!id) return null;
        const team = teamById.get(id);
        return {
          id: team ? id : null,
          name: team?.name ?? "Unknown",
          flightId: team?.flightId ?? null,
          isGhost: Boolean(team?.isGhost),
          excluded: Boolean(team?.excludeFromStandings),
        };
      };
      let winner: PresentedMatch["winner"] = null;
      if (match.margin === "halved") winner = "halved";
      else if (match.winnerTeamId && match.winnerTeamId === match.teamAId) winner = "a";
      else if (match.winnerTeamId && match.winnerTeamId === match.teamBId) winner = "b";

      const flightId = (() => {
        const ids = [side(match.teamAId)?.flightId, side(match.teamBId)?.flightId].filter(
          (id): id is string => Boolean(id),
        );
        const unique = [...new Set(ids)];
        return unique.length === 1 ? unique[0] : null;
      })();
      const flight = flightId ? flights.find((item) => item.id === flightId) : undefined;

      return {
        id: match.id,
        slotId: match.slotId,
        time: slot?.time ?? null,
        bay: slot?.bay ?? null,
        flightTag: flight && !match.isOpen ? flightMark(flight.name) : null,
        flightName: flight && !match.isOpen ? flight.name : null,
        sideA: side(match.teamAId),
        sideB: side(match.teamBId),
        isParMatch: match.isParMatch,
        isOpen: match.isOpen,
        margin: match.margin,
        winner,
        status: match.status,
        note: match.note,
        sortOrder: match.sortOrder,
      };
    });
}

/** The real team that drew PAR, ignoring unknown entries. */
export function ghostDraw(matches: PresentedMatch[]): string | null {
  const match = matches.find(
    (item) =>
      item.isParMatch &&
      !item.isOpen &&
      !item.sideA?.excluded &&
      !item.sideB?.excluded,
  );
  if (!match) return null;
  if (match.sideB?.isGhost) return match.sideA?.name ?? null;
  if (match.sideA?.isGhost) return match.sideB?.name ?? null;
  return null;
}

export function hasExcludedSide(matches: PresentedMatch[]): boolean {
  return matches.some((match) => match.sideA?.excluded || match.sideB?.excluded);
}

/** The flight a match belongs to, when both sides agree. Open bays have none. */
export function matchFlightId(match: PresentedMatch): string | null {
  if (match.isOpen) return null;
  const ids = [match.sideA?.flightId, match.sideB?.flightId].filter(
    (id): id is string => Boolean(id),
  );
  const unique = [...new Set(ids)];
  return unique.length === 1 ? unique[0] : null;
}
