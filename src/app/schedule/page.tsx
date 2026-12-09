import Link from "next/link";
import { data, isLeagueConnected } from "@/lib/data";
import { NotConnected } from "@/components/NotConnected";
import { TeamLink } from "@/components/TeamLink";
import { weekHasCard, weekPhase, weekSlug } from "@/lib/data/calendar";
import { coursePath } from "@/lib/data/slug";
import { formatWeekSpan } from "@/lib/data/format";
import { ghostDraw, presentWeekMatches } from "@/lib/present";
import { getLeagueToday } from "@/lib/today";
import { PageHeader } from "@/components/PageHeader";

export const metadata = {
  title: "Schedule",
};

export default async function SchedulePage() {
  if (!isLeagueConnected()) return <NotConnected />;
  const today = await getLeagueToday();
  const [weeks, teams, matches, slots, league] = await Promise.all([
    data.getWeeks(),
    data.getTeams(),
    data.getMatches(),
    data.getSlots(),
    data.getLeague(),
  ]);

  return (
    <main id="content">
      <PageHeader eyebrow="Schedule" title="The season">
        <p>{`${league.name}. ${league.format}. ${league.nineLabel}.`}</p>
        <p>Wednesdays on the card: Nov 4 through Jan 6, then playoffs Jan 13–14.</p>
      </PageHeader>

      <ol className="space-y-3">
        {weeks.map((week) => {
          const phase = weekPhase(week, today);
          const posted = weekHasCard(matches, week.id);
          const card = presentWeekMatches(matches, teams, slots, week.id);
          const drew = ghostDraw(card);
          const drewTeam = drew ? teams.find((item) => item.name === drew) : undefined;
          const slug = weekSlug(week);
          const label =
            phase === "today" ? "Tonight" : phase === "past" ? "Played" : "Upcoming";

          return (
            <li key={week.id} className="rounded-xl border border-line bg-raised px-4 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
                  {week.kind === "playoff" ? "Playoffs" : `Week ${week.weekNumber}`}
                  <span className="text-muted"> · {label}</span>
                </p>
                <p className="text-sm text-muted">{formatWeekSpan(week.date, week.endDate)}</p>
              </div>
              <h2 className="mt-1 font-display text-2xl leading-none text-cream">
                {week.kind === "playoff" ? (
                  (week.formatNote ?? "Format TBD")
                ) : week.course ? (
                  <Link
                    href={coursePath(week.course)}
                    className="underline decoration-line/60 underline-offset-2 hover:text-gold"
                  >
                    {week.course}
                  </Link>
                ) : (
                  "Course TBD"
                )}
              </h2>
              {week.kind === "regular" ? (
                <p className="mt-2 text-sm text-muted">
                  PAR on{" "}
                  {week.parCourse ? (
                    <Link
                      href={coursePath(week.parCourse)}
                      className="underline decoration-line/60 underline-offset-2 hover:text-gold"
                    >
                      {week.parCourse}
                    </Link>
                  ) : (
                    "the ghost course"
                  )}
                  {drew ? (
                    <>
                      {" · "}
                      {drewTeam ? (
                        <TeamLink name={drewTeam.name} id={drewTeam.id} className="text-cream" />
                      ) : (
                        drew
                      )}{" "}
                      drew the ghost
                    </>
                  ) : null}
                </p>
              ) : null}
              {!posted && phase !== "past" ? (
                <p className="mt-3 font-display text-xl leading-none text-gold">
                  TBD. The shop’s still cooking.
                </p>
              ) : null}
              <p className="mt-3 text-sm">
                {phase === "past" && posted ? (
                  <Link href={`/results/${slug}`} className="font-medium text-gold">
                    Scores
                  </Link>
                ) : null}
                {phase === "today" && posted ? (
                  <Link href="/" className="font-medium text-gold">
                    Tonight’s card
                  </Link>
                ) : null}
                {phase !== "past" && !posted ? (
                  <span className="text-muted">No matchups posted.</span>
                ) : null}
              </p>
            </li>
          );
        })}
      </ol>

      <p className="mt-5 text-sm text-muted">Off the card: Nov 25, Dec 23, and Dec 30.</p>
    </main>
  );
}
