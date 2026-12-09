import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Cooking } from "@/components/Cooking";
import { CourseFacts } from "@/components/CourseFacts";
import { MatchList } from "@/components/MatchList";
import { PageHeader } from "@/components/PageHeader";
import { TeamLink } from "@/components/TeamLink";
import { WeekSwitcher } from "@/components/WeekSwitcher";
import { data, isLeagueConnected } from "@/lib/data";
import { NotConnected } from "@/components/NotConnected";
import { weekStaticParams } from "@/lib/week-params";
import { findWeekBySlug, weekHasCard } from "@/lib/data/calendar";
import { courseByName } from "@/lib/data/course-stats";
import { formatWeekSpan } from "@/lib/data/format";
import { ghostDraw, hasExcludedSide, presentWeekMatches } from "@/lib/present";

export async function generateStaticParams() {
  return weekStaticParams();
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ week: string }>;
}): Promise<Metadata> {
  const { week } = await params;
  return {
    title: week === "playoffs" ? "Playoff results" : `Week ${week} results`,
  };
}

export default async function ResultsWeekPage({
  params,
}: {
  params: Promise<{ week: string }>;
}) {
  if (!isLeagueConnected()) return <NotConnected />;
  const { week: slug } = await params;
  const [weeks, teams, matches, slots, courses, flights] = await Promise.all([
    data.getWeeks(),
    data.getTeams(),
    data.getMatches(),
    data.getSlots(),
    data.getCourses(),
    data.getFlights(),
  ]);
  const week = findWeekBySlug(weeks, slug);
  if (!week) notFound();

  const card = presentWeekMatches(matches, teams, slots, week.id, flights);
  const posted = weekHasCard(matches, week.id);
  const scored = card.some(
    (match) => match.status === "completed" || match.status === "unfinished",
  );
  const drew = ghostDraw(card);
  const drewTeam = drew ? teams.find((team) => team.name === drew) : undefined;
  const title = week.kind === "playoff" ? "Playoffs" : `Week ${week.weekNumber}`;

  return (
    <main id="content">
      <PageHeader eyebrow="Results" title={title}>
        <p>
          {formatWeekSpan(week.date, week.endDate)}
          {week.course ? ` · ${week.course}` : ""}
        </p>
        <p>Back-nine match play. The margin is where somebody ran out of holes.</p>
      </PageHeader>
      <WeekSwitcher weeks={weeks} active={slug} basePath="/results" />

      {week.kind === "regular" ? (
        <div className="mb-5 space-y-3 rounded-xl border border-line bg-olive-deep px-4 py-3 text-sm leading-6">
          <CourseFacts
            label="Field"
            name={week.course}
            course={week.course ? courseByName(courses, week.course) : undefined}
          />
          <CourseFacts
            label="PAR"
            name={week.parCourse || null}
            course={week.parCourse ? courseByName(courses, week.parCourse) : undefined}
            trailing={
              drewTeam ? (
                <>
                  <TeamLink
                    name={drewTeam.name}
                    id={drewTeam.id}
                    ghost={drewTeam.isGhost}
                    className="text-cream"
                  />{" "}
                  drew the ghost
                </>
              ) : drew ? (
                `${drew} drew the ghost`
              ) : null
            }
          />
        </div>
      ) : null}

      {posted ? (
        <>
          {scored ? null : (
            <p className="mb-4 text-sm text-muted">Scores aren’t in. Here’s the card anyway.</p>
          )}
          <MatchList matches={card} />
          {hasExcludedSide(card) ? (
            <p className="mt-4 text-xs leading-5 text-muted">
              One entry on this card isn’t on a roster. Nobody’s claimed it, so it stays off the
              roster and the board.
            </p>
          ) : null}
        </>
      ) : (
        <Cooking
          detail={
            week.formatNote
              ? `${week.formatNote}. The card isn’t posted.`
              : "No card for this one yet."
          }
        />
      )}
    </main>
  );
}
