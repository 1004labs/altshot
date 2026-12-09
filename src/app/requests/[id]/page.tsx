import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NotConnected } from "@/components/NotConnected";
import { PageHeader } from "@/components/PageHeader";
import { RequestVotes } from "@/components/RequestVotes";
import { data, isLeagueConnected } from "@/lib/data";
import { loadMoveBoard } from "@/lib/data/move-board";
import { formatTeeTime } from "@/lib/data/format";
import { buildTeeSheet } from "@/lib/tee-sheet";
import { presentWeekMatches } from "@/lib/present";

export async function generateStaticParams() {
  if (!isLeagueConnected()) return [{ id: "preview" }];
  const board = await loadMoveBoard();
  const params = board.requests.map((request) => ({ id: request.id }));
  return params.length > 0 ? params : [{ id: "preview" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return { title: `Request ${id.slice(0, 8)}` };
}

export default async function RequestPage({ params }: { params: Promise<{ id: string }> }) {
  if (!isLeagueConnected()) return <NotConnected />;
  const { id } = await params;
  const [board, teams, matches, slots, weeks, flights, players] = await Promise.all([
    loadMoveBoard(),
    data.getTeams(),
    data.getMatches(),
    data.getSlots(),
    data.getWeeks(),
    data.getFlights(),
    data.getPlayers(),
  ]);
  if (!board.available) {
    return (
      <main id="content">
        <PageHeader eyebrow="Request" title="Not open">
          <p>The approval desk isn’t open yet.</p>
        </PageHeader>
      </main>
    );
  }
  const request = board.requests.find((item) => item.id === id);
  if (!request) notFound();
  const match = matches.find((item) => item.id === request.matchId);
  const week = weeks.find((item) => item.id === match?.weekId);
  const card = week ? presentWeekMatches(matches, teams, slots, week.id, flights) : [];
  const sheet = week ? buildTeeSheet(slots, card, week.id) : [];
  const slotLabel = (slotId: string) => {
    for (const group of sheet) {
      const bay = group.bays.find((item) => item.slotId === slotId);
      if (!bay) continue;
      const tee = formatTeeTime(bay.time);
      return `${tee.clock} ${tee.meridiem} · ${bay.bayLabel}`;
    }
    return "a bay";
  };
  const events = board.events.filter((event) => event.requestId === request.id);

  return (
    <main id="content">
      <PageHeader eyebrow="Request" title={request.label}>
        <p>
          {request.status}
          {request.note ? ` · ${request.note}` : ""}
        </p>
      </PageHeader>
      {request.status === "pending" ? (
        <RequestVotes
          request={request}
          players={players.map((player) => ({ id: player.id, name: player.name }))}
          slotLabel={slotLabel}
        />
      ) : (
        <p className="text-sm text-muted">This one’s closed.</p>
      )}
      {events.length > 0 ? (
        <section className="mt-6">
          <h2 className="font-display text-3xl leading-none text-cream">What happened</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            {events.map((event) => (
              <li key={event.id}>
                {event.kind}
                {event.detail ? ` · ${event.detail}` : ""}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <p className="mt-6 text-sm">
        <Link href="/requests" className="font-medium text-gold">
          All requests
        </Link>
      </p>
    </main>
  );
}
