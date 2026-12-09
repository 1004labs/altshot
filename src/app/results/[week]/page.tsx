import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Cooking } from "@/components/Cooking";
import { MatchList } from "@/components/MatchList";
import { PageHeader } from "@/components/PageHeader";
import { WeekSwitcher } from "@/components/WeekSwitcher";
import { data, isLeagueConnected } from "@/lib/data";
import { NotConnected } from "@/components/NotConnected";
import { weekStaticParams } from "@/lib/week-params";
import { findWeekBySlug, weekHasCard } from "@/lib/data/calendar";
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
  const [weeks, teams, matches, slots] = await Promise.all([
    data.getWeeks(),
    data.getTeams(),
    data.getMatches(),
    data.getSlots(),
  ]);
  const week = findWeekBySlug(weeks, slug);
  if (!week) notFound();

  const card = presentWeekMatches(matches, teams, slots, week.id);
  const posted = weekHasCard(matches, week.id);
  const scored = card.some(
    (match) => match.status === "completed" || match.status === "unfinished",
  );
  const drew = ghostDraw(card);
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
        <div className="mb-5 rounded-xl border border-line bg-olive-deep px-4 py-3 text-sm leading-6">
          <p>
            <span className="text-muted">Field · </span>
            {week.course ?? "Course still with the shop."}
          </p>
          <p>
            <span className="text-gold">PAR · </span>
            {week.parCourse}
            {drew ? ` · ${drew} drew the ghost` : ""}
          </p>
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
