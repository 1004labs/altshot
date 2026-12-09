import { PageHeader } from "@/components/PageHeader";
import { StandingsTable } from "@/components/StandingsTable";
import { data, isLeagueConnected } from "@/lib/data";
import { NotConnected } from "@/components/NotConnected";
import { formatShortDate } from "@/lib/data/format";

export const metadata = {
  title: "Standings",
};

export default async function StandingsPage() {
  if (!isLeagueConnected()) return <NotConnected />;
  const standings = await data.getStandings();
  const through = standings[0]?.weeks.at(-1);

  return (
    <main id="content">
      <PageHeader eyebrow="Standings" title="The board">
        <p>
          {`Counted from the match cards${
            through ? `, through ${formatShortDate(through.date)}` : ""
          }. A win is 1, a half is ½, unfinished is 0.`}
        </p>
        <p>Tiebreaker is head-to-head. Tied teams share a rank, and the row says so.</p>
      </PageHeader>
      <p className="mb-4 text-xs text-muted">Tap a column to sort.</p>
      <div className="space-y-6">
        {standings.map((flight) => (
          <section key={flight.flightId} className="overflow-hidden rounded-xl border border-line bg-raised">
            <h2 className="px-3 pt-3 font-display text-2xl leading-none text-cream">{flight.flightName}</h2>
            <StandingsTable flightName={flight.flightName} weeks={flight.weeks} rows={flight.rows} />
          </section>
        ))}
      </div>
    </main>
  );
}
