import Link from "next/link";
import { NotConnected } from "@/components/NotConnected";
import { PageHeader } from "@/components/PageHeader";
import { isLeagueConnected } from "@/lib/data";
import { loadMoveBoard } from "@/lib/data/move-board";

export const metadata = { title: "Requests" };

export default async function RequestsPage() {
  if (!isLeagueConnected()) return <NotConnected />;
  const board = await loadMoveBoard();
  return (
    <main id="content">
      <PageHeader eyebrow="Requests" title="Swaps">
        <p>A move waits until the players who have to say yes have said it. Then the first bay that clears swaps.</p>
        {!board.available ? <p>The approval desk isn’t open yet.</p> : null}
      </PageHeader>
      {board.requests.length === 0 ? (
        <p className="text-sm text-muted">No requests on the sheet.</p>
      ) : (
        <ul className="space-y-2">
          {board.requests.map((request) => (
            <li key={request.id} className="rounded-xl border border-line bg-raised px-3 py-3">
              <Link href={`/requests/${request.id}`} className="font-medium text-cream underline underline-offset-2">
                {request.label}
              </Link>
              <p className="mt-1 text-xs uppercase tracking-[0.14em] text-gold">{request.status}</p>
              <p className="mt-1 text-sm text-muted">
                {request.targets.length} {request.targets.length === 1 ? "bay" : "bays"}
                {request.note ? ` · ${request.note}` : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
