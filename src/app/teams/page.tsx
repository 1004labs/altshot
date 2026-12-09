import { GhostChip } from "@/components/GhostChip";
import { PageHeader } from "@/components/PageHeader";
import { data, isLeagueConnected } from "@/lib/data";
import { NotConnected } from "@/components/NotConnected";
import { teamPath } from "@/lib/data/slug";
import type { Team } from "@/lib/data/types";
import Link from "next/link";

export const metadata = {
  title: "Teams",
};

function byRoster(a: Team, b: Team): number {
  return Number(a.isGhost) - Number(b.isGhost) || a.name.localeCompare(b.name);
}

export default async function TeamsPage() {
  if (!isLeagueConnected()) return <NotConnected />;
  const [league, flights, teams, players] = await Promise.all([
    data.getLeague(),
    data.getFlights(),
    data.getTeams(),
    data.getPlayers(),
  ]);
  const admin = players.find((player) => player.isAdmin);

  return (
    <main id="content">
      <PageHeader eyebrow="Teams" title="The roster">
        <p>Thirteen duos, two flights, and PAR, who does not swing.</p>
        <p>{`Handicaps and emails aren’t in the book yet. ${league.nineLabel}.`}</p>
      </PageHeader>

      {admin ? (
        <aside className="mb-6 rounded-xl border border-gold/50 bg-olive-deep px-4 py-3 text-sm leading-6">
          <p className="font-medium text-cream">{admin.name}</p>
          <p className="text-muted">
            {league.adminRole}. Runs the group text and the tee sheet. Not a playing team.
          </p>
        </aside>
      ) : null}

      <div className="space-y-8">
        {flights.map((flight) => {
          const roster = teams.filter((team) => team.flightId === flight.id).sort(byRoster);
          return (
            <section key={flight.id}>
              <h2 className="font-display text-3xl leading-none text-cream">{flight.name}</h2>
              <ul className="mt-3 overflow-hidden rounded-xl border border-line bg-raised">
                {roster.map((team) => (
                  <li key={team.id} className="border-t border-line first:border-t-0">
                    <Link href={teamPath(team.name)} className="block px-3 py-3 hover:bg-olive-deep">
                      <p className="text-cream">
                        <span className={team.isGhost ? "italic" : "font-medium"}>{team.name}</span>
                        {team.isGhost ? <GhostChip /> : null}
                      </p>
                      {team.isGhost ? (
                        <p className="mt-0.5 text-sm text-muted">
                          Always on the card. Never on the tee. Out of the skins pot.
                        </p>
                      ) : team.players.length > 0 ? (
                        <p className="mt-0.5 text-sm text-muted">
                          {team.players.map((player) => player.name).join(" · ")}
                        </p>
                      ) : (
                        <p className="mt-0.5 text-sm text-muted">{team.note}</p>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <p className="mt-6 text-xs leading-5 text-muted">
        Some entries in the results aren’t a team we can name, so they aren’t on this roster
        or the board.
      </p>
    </main>
  );
}
