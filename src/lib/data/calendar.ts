import { leagueDayEnd } from "./format";
import type { Match, Week } from "./types";

export type WeekPhase = "past" | "today" | "upcoming";

/** Next card on the board: the week that includes today, else the following one. */
export function selectFeaturedWeek(weeks: Week[], today: string): Week {
  const sorted = [...weeks].sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length === 0) {
    throw new Error("Season has no weeks.");
  }
  const onDeck = sorted.find((week) => leagueDayEnd(week.date, week.endDate) >= today);
  return onDeck ?? sorted[sorted.length - 1];
}

export function weekPhase(week: Week, today: string): WeekPhase {
  const end = leagueDayEnd(week.date, week.endDate);
  if (end < today) return "past";
  if (week.date > today) return "upcoming";
  return "today";
}

export function weekSlug(week: Week): string {
  if (week.kind === "playoff") return "playoffs";
  return String(week.weekNumber);
}

export function weekHasCard(matches: Match[], weekId: string): boolean {
  return matches.some((match) => match.weekId === weekId);
}

export function latestScoredWeek(weeks: Week[], matches: Match[]): Week | null {
  const scoredWeekIds = new Set(
    matches
      .filter(
        (match) => match.status === "completed" || match.status === "unfinished",
      )
      .map((match) => match.weekId),
  );
  const scored = weeks
    .filter((week) => week.kind === "regular" && scoredWeekIds.has(week.id))
    .sort((a, b) => (a.weekNumber ?? 0) - (b.weekNumber ?? 0));
  return scored.at(-1) ?? null;
}

export function findWeekBySlug(weeks: Week[], slug: string): Week | undefined {
  return weeks.find((week) => weekSlug(week) === slug);
}
