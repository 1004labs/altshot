import { seasonEndDate, skinCountsAsWon, skinHolderId, skinResult } from "./skin-status";
import type { Course, Skin, Week } from "./types";
import type { SkinResult } from "./skin-status";

export function courseByName(courses: Course[], name: string): Course | undefined {
  return courses.find((course) => course.name === name);
}

export function parOn(course: Course | undefined, hole: number): number | null {
  return course?.holes.find((row) => row.hole === hole)?.par ?? null;
}

export type CourseHoleLine = {
  hole: number;
  par: number | null;
  net: number | null;
  holderId: string | null;
  result: SkinResult;
};

export type CourseWeekStat = {
  week: Week;
  role: "Field" | "PAR";
  posted: number;
  averageLowNet: number | null;
  lowNet: number | null;
  lowHoles: number[];
  skinsWon: number;
  holesPending: number;
  /** Null when this course has no hole pars to compare against. */
  underPar: number | null;
  holes: CourseHoleLine[];
};

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * One block per week the league put this course on the card.
 * Nets are the low net on each hole, which is all the sheet stores.
 */
export function statsForCourse(
  courseName: string,
  weeks: Week[],
  skins: Skin[],
  course: Course | undefined,
  today: string,
): CourseWeekStat[] {
  const parsKnown = (course?.holes.some((hole) => hole.par != null) ?? false);
  const seasonEnd = seasonEndDate(weeks);
  const relevant = weeks.filter(
    (week) =>
      week.course === courseName ||
      week.parCourse === courseName ||
      skins.some((skin) => skin.weekId === week.id && skin.course === courseName),
  );

  return relevant
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((week) => {
      const rows = skins
        .filter((skin) => skin.weekId === week.id && skin.course === courseName)
        .sort((a, b) => a.hole - b.hole);
      const holes: CourseHoleLine[] = rows.map((skin) => ({
        hole: skin.hole,
        par: parOn(course, skin.hole),
        net: skin.lowestNet,
        holderId: skinHolderId(skin),
        result: skinResult(skin, week, today, seasonEnd),
      }));
      const posted = holes.filter((hole) => hole.net != null);
      const nets = posted.map((hole) => hole.net as number);
      const lowNet = nets.length ? Math.min(...nets) : null;
      let underPar: number | null = null;
      if (parsKnown) {
        underPar = holes.filter(
          (hole) => hole.net != null && hole.par != null && hole.net < hole.par,
        ).length;
      }
      const role: "Field" | "PAR" = week.parCourse === courseName && week.course !== courseName
        ? "PAR"
        : "Field";
      return {
        week,
        role,
        posted: posted.length,
        averageLowNet: nets.length
          ? round1(nets.reduce((sum, net) => sum + net, 0) / nets.length)
          : null,
        lowNet,
        lowHoles: lowNet == null ? [] : posted.filter((hole) => hole.net === lowNet).map((hole) => hole.hole),
        skinsWon: rows.filter((skin) => skinCountsAsWon(skin, week, today, seasonEnd)).length,
        holesPending: holes.filter((hole) => hole.result === "pending").length,
        underPar,
        holes,
      };
    });
}
