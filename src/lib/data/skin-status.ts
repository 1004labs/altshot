import type { Skin, Week } from "./types";

/** The ghost course. Skins against it are not won until the year is over. */
export function isStAndrewsCourse(course: string): boolean {
  return /st\.?\s*andrews/i.test(course);
}

/**
 * Week 1 holes against St Andrews stay pending through December 31 of that
 * week's year, even when the database already has a winner. After that date
 * they count as won.
 */
export function isYearEndPendingSkin(
  skin: Pick<Skin, "course">,
  week: Pick<Week, "weekNumber" | "date"> | undefined,
  today: string,
): boolean {
  if (!week || week.weekNumber !== 1) return false;
  if (!isStAndrewsCourse(skin.course)) return false;
  const year = week.date.slice(0, 4);
  if (!/^\d{4}$/.test(year)) return false;
  return today <= `${year}-12-31`;
}

export type SkinResult = "won" | "tied" | "pending";

export function skinResult(
  skin: Pick<Skin, "course" | "status">,
  week: Pick<Week, "weekNumber" | "date"> | undefined,
  today: string,
): SkinResult {
  if (isYearEndPendingSkin(skin, week, today)) return "pending";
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
): boolean {
  return (
    skin.status === "won" &&
    skin.skinAwarded > 0 &&
    skin.winnerTeamId != null &&
    !isYearEndPendingSkin(skin, week, today)
  );
}
