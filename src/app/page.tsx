import Link from "next/link";
import { Cooking } from "@/components/Cooking";
import { CourseFacts } from "@/components/CourseFacts";
import { MatchList } from "@/components/MatchList";
import { PageHeader } from "@/components/PageHeader";
import { TeamLink } from "@/components/TeamLink";
import { data, isLeagueConnected } from "@/lib/data";
import { NotConnected } from "@/components/NotConnected";
import { selectFeaturedWeek, weekHasCard, weekPhase } from "@/lib/data/calendar";
import { courseByName } from "@/lib/data/course-stats";
import { formatMonthDay, formatShortDate, formatTotal, formatWeekday, formatWeekSpan } from "@/lib/data/format";
import { ghostDraw, matchFlightId, presentWeekMatches } from "@/lib/present";
import { getLeagueToday } from "@/lib/today";

export const metadata = {
  title: "This Week",
};

export default async function HomePage() {
  if (!isLeagueConnected()) return <NotConnected />;
  const today = await getLeagueToday();
  const [league, weeks, teams, matches, slots, standings, flights, courses] = await Promise.all([
    data.getLeague(),
    data.getWeeks(),
    data.getTeams(),
    data.getMatches(),
    data.getSlots(),
    data.getStandings(),
    data.getFlights(),
    data.getCourses(),
  ]);

  const featured = selectFeaturedWeek(weeks, today);
  const phase = weekPhase(featured, today);
  const card = presentWeekMatches(matches, teams, slots, featured.id);
  const posted = weekHasCard(matches, featured.id);
  const drew = ghostDraw(card);
  const drewTeam = drew ? teams.find((team) => team.name === drew) : undefined;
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
        <div className="mb-5 space-y-3 rounded-xl border border-line bg-olive-deep px-4 py-3 text-sm leading-6">
          <CourseFacts
            label="Field"
            name={featured.course}
            course={featured.course ? courseByName(courses, featured.course) : undefined}
          />
          <CourseFacts
            label="PAR"
            name={featured.parCourse || null}
            course={featured.parCourse ? courseByName(courses, featured.parCourse) : undefined}
            trailing={
              drewTeam ? (
                <>
                  <TeamLink
                    name={drewTeam.name}
                    id={drewTeam.id}
                    ghost={drewTeam.isGhost}
                    className="text-cream"
                  />{" "}
                  drew
                  the ghost
                </>
              ) : drew ? (
                `${drew} drew the ghost`
              ) : null
            }
          />
          <p className="text-muted">Same card for both flights.</p>
        </div>
      ) : null}

      {posted ? (
        <div className="space-y-6">
          {card.some((match) => match.time) ? (
            <p className="text-sm text-muted">Two bays a tee time. Nobody said which screen is which.</p>
          ) : null}
          {flights.map((flight) => {
            const group = card.filter((match) => matchFlightId(match) === flight.id);
            if (group.length === 0) return null;
            return (
              <section key={flight.id}>
                <h2 className="mb-2 font-display text-3xl leading-none text-cream">{flight.name}</h2>
                <MatchList matches={group} />
              </section>
            );
          })}
          {card.some((match) => match.isOpen) ? (
            <section>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted">
                Open bay
              </h2>
              <MatchList matches={card.filter((match) => match.isOpen)} />
            </section>
          ) : null}
          {card.some((match) => !match.isOpen && matchFlightId(match) == null) ? (
            <section>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted">
                Also on the card
              </h2>
              <MatchList
                matches={card.filter((match) => !match.isOpen && matchFlightId(match) == null)}
              />
            </section>
          ) : null}
        </div>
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
                      <TeamLink name={row.teamName} id={row.teamId} ghost={row.isGhost} />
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
