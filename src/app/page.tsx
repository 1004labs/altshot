import Link from "next/link";
import { Cooking } from "@/components/Cooking";
import { MatchList } from "@/components/MatchList";
import { PageHeader } from "@/components/PageHeader";
import { data, isLeagueConnected } from "@/lib/data";
import { NotConnected } from "@/components/NotConnected";
import { selectFeaturedWeek, weekHasCard, weekPhase } from "@/lib/data/calendar";
import { formatMonthDay, formatShortDate, formatTotal, formatWeekday, formatWeekSpan } from "@/lib/data/format";
import { ghostDraw, presentWeekMatches } from "@/lib/present";
import { getLeagueToday } from "@/lib/today";

export const metadata = {
  title: "This Week",
};

export default async function HomePage() {
  if (!isLeagueConnected()) return <NotConnected />;
  const today = await getLeagueToday();
  const [league, weeks, teams, matches, slots, standings] = await Promise.all([
    data.getLeague(),
    data.getWeeks(),
    data.getTeams(),
    data.getMatches(),
    data.getSlots(),
    data.getStandings(),
  ]);

  const featured = selectFeaturedWeek(weeks, today);
  const phase = weekPhase(featured, today);
  const card = presentWeekMatches(matches, teams, slots, featured.id);
  const posted = weekHasCard(matches, featured.id);
  const drew = ghostDraw(card);
  const through = standings[0]?.weeks.at(-1);
  const eyebrow =
    phase === "today" ? "Tonight" : phase === "past" ? "Last on the card" : "Up next";
  const title = featured.kind === "playoff" ? "Playoffs" : formatMonthDay(featured.date);
  const when =
    featured.kind === "playoff"
      ? formatWeekSpan(featured.date, featured.endDate)
      : `${formatWeekday(featured.date)} · Week ${featured.weekNumber}`;

  return (
    <main id="content">
      <PageHeader eyebrow={eyebrow} title={title}>
        <p>
          {when} · {league.nineLabel}
        </p>
      </PageHeader>

      {featured.kind === "regular" ? (
        <div className="mb-5 rounded-xl border border-line bg-olive-deep px-4 py-3 text-sm leading-6">
          <p>
            <span className="text-muted">Field · </span>
            {featured.course ?? "Course still with the shop."}
          </p>
          <p>
            <span className="text-gold">PAR · </span>
            {featured.parCourse}
            {drew ? ` · ${drew} drew the ghost` : ""}
          </p>
        </div>
      ) : null}

      {posted ? (
        <MatchList
          matches={card}
          timedHint={
            card.some((match) => match.time)
              ? "Two bays a tee time. Nobody said which screen is which."
              : undefined
          }
        />
      ) : (
        <Cooking
          detail={
            featured.formatNote
              ? `${featured.formatNote}. Arguments are already on the tee sheet.`
              : "The card isn’t posted. The group text will know first."
          }
        />
      )}

      {featured.scheduleNote ? (
        <p className="mt-4 text-xs leading-5 text-muted">{featured.scheduleNote}</p>
      ) : null}

      <section className="mt-10">
        <div className="mb-3 flex items-end justify-between gap-3">
          <h2 className="font-display text-3xl leading-none text-cream">The board</h2>
          <Link href="/standings" className="text-sm font-medium text-gold">
            Full board
          </Link>
        </div>
        <p className="mb-4 text-sm leading-6 text-muted">
          {through
            ? `Through ${formatShortDate(through.date)}. Tiebreaker is head-to-head. Ties share a rank.`
            : "No scored weeks yet."}
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {standings.map((flight) => (
            <div key={flight.flightId} className="rounded-xl border border-line bg-raised px-3 py-3">
              <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
                {flight.flightName}
              </h3>
              <ol className="mt-1">
                {flight.rows.map((row) => (
                  <li
                    key={row.teamId}
                    className="flex items-baseline justify-between gap-3 border-t border-line py-1.5 first:border-t-0"
                  >
                    <span className="min-w-0">
                      <span className="mr-2 inline-block w-4 tabular-nums text-gold">{row.rank}</span>
                      <span className={row.isGhost ? "italic" : undefined}>{row.teamName}</span>
                      {row.tied ? <span className="text-muted"> · tied</span> : null}
                    </span>
                    <span className="font-semibold tabular-nums">{formatTotal(row.total)}</span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
