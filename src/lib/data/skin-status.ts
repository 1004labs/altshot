import type { Skin, Week } from "./types";

/** The ghost course. Skins against it are not won until the season is over. */
export function isStAndrewsCourse(course: string): boolean {
  return /st\.?\s*andrews/i.test(course);
}

function dated(value: string | null | undefined): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/**
 * The season ends on the last week's ends_on. When that column is blank,
 * the week's own date is the end. The raw ends_on is the cutoff, including
 * a Thursday on the playoff row.
 */
export function seasonEndDate(weeks: Pick<Week, "date" | "endDate">[]): string | null {
  const datedWeeks = weeks.filter((week) => dated(week.date));
  if (datedWeeks.length === 0) return null;
  const last = datedWeeks.reduce((best, week) => {
    if (week.date > best.date) return week;
    if (week.date === best.date && (week.endDate ?? week.date) > (best.endDate ?? best.date)) {
      return week;
    }
    return best;
  });
  return dated(last.endDate) ? last.endDate : last.date;
}

/**
 * Week 1 holes against St Andrews stay pending through the last day of the
 * season. After that date they count as won. With no season end in the data,
 * they stay pending.
 */
export function isSeasonPendingSkin(
  skin: Pick<Skin, "course">,
  week: Pick<Week, "weekNumber" | "date"> | undefined,
  today: string,
  seasonEnd: string | null,
): boolean {
  if (!week || week.weekNumber !== 1) return false;
  if (!isStAndrewsCourse(skin.course)) return false;
  if (!dated(seasonEnd)) return true;
  return today <= seasonEnd;
}

export type SkinResult = "won" | "tied" | "pending";

export function skinResult(
  skin: Pick<Skin, "course" | "status">,
  week: Pick<Week, "weekNumber" | "date"> | undefined,
  today: string,
  seasonEnd: string | null,
): SkinResult {
  if (isSeasonPendingSkin(skin, week, today, seasonEnd)) return "pending";
  if (skin.status === "won") return "won";
  if (skin.status === "tied") return "tied";
  return "pending";
}

/** The team holding the low net, when the sheet names exactly one. */
export function skinHolderId(skin: Pick<Skin, "status" | "winnerTeamId">): string | null {
  if (skin.status !== "won") return null;
  return skin.winnerTeamId;
}

export function skinCountsAsWon(
  skin: Pick<Skin, "course" | "status" | "winnerTeamId" | "skinAwarded">,
  week: Pick<Week, "weekNumber" | "date"> | undefined,
  today: string,
  seasonEnd: string | null,
): boolean {
  return (
    skin.status === "won" &&
    skin.skinAwarded > 0 &&
    skin.winnerTeamId != null &&
    !isSeasonPendingSkin(skin, week, today, seasonEnd)
  );
}
