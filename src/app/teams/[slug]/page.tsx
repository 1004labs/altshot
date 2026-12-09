import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GhostChip } from "@/components/GhostChip";
import { NeedsOk } from "@/components/NeedsOk";
import { NetScore } from "@/components/NetScore";
import { NotConnected } from "@/components/NotConnected";
import { PageHeader } from "@/components/PageHeader";
import { SkinCount } from "@/components/SkinCount";
import { TeamLink } from "@/components/TeamLink";
import { data, isLeagueConnected } from "@/lib/data";
import { courseByName, parOn } from "@/lib/data/course-stats";
import { formatShortDate, formatWeekPoints } from "@/lib/data/format";
import { seasonEndDate, skinHolderId, skinResult } from "@/lib/data/skin-status";
import { coursePath, slugify } from "@/lib/data/slug";
import { summarizeTeam } from "@/lib/data/team-summary";
import type { Match, Team, Week } from "@/lib/data/types";
import { loadMoveBoard } from "@/lib/data/move-board";
import { owesOn } from "@/lib/moves/board";
import { getLeagueToday } from "@/lib/today";

export async function generateStaticParams() {
  if (!isLeagueConnected()) return [{ slug: "preview" }];
  const teams = await data.getTeams();
  const params = teams.map((team) => ({ slug: slugify(team.name) }));
  return params.length > 0 ? params : [{ slug: "preview" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!isLeagueConnected()) return { title: "Team" };
  const teams = await data.getTeams();
  const team = teams.find((item) => slugify(item.name) === slug);
  return { title: team?.name ?? "Team" };
}

function opponent(match: Match, team: Team, teams: Team[]): Team | null {
  const id = match.teamAId === team.id ? match.teamBId : match.teamAId;
  if (!id) return null;
  return teams.find((item) => item.id === id) ?? null;
}

function pointsFor(match: Match, team: Team): number {
  return match.teamAId === team.id ? match.teamAPoints : match.teamBPoints;
}

export default async function TeamPage({ params }: { params: Promise<{ slug: string }> }) {
  if (!isLeagueConnected()) return <NotConnected />;
  const { slug } = await params;
  const [teams, flights, weeks, matches, skins, courses, today, board] = await Promise.all([
    data.getTeams(),
    data.getFlights(),
    data.getWeeks(),
    data.getMatches(),
    data.getSkins(),
    data.getCourses(),
    getLeagueToday(),
    loadMoveBoard(),
  ]);
  const team = teams.find((item) => slugify(item.name) === slug);
  if (!team) notFound();

  const flight = flights.find((item) => item.id === team.flightId);
  const summary = summarizeTeam(team, teams, matches);
  const weekById = new Map(weeks.map((week) => [week.id, week]));
  const card = matches
    .filter((match) => match.teamAId === team.id || match.teamBId === team.id)
    .map((match) => ({ match, week: weekById.get(match.weekId) }))
    .filter((row): row is { match: Match; week: Week } => row.week != null)
    .sort((a, b) => a.week.date.localeCompare(b.week.date) || a.match.sortOrder - b.match.sortOrder);

  const held = skins
    .filter((skin) => skinHolderId(skin) === team.id)
    .map((skin) => ({ skin, week: weekById.get(skin.weekId) }))
    .filter((row): row is { skin: (typeof skins)[number]; week: Week } => row.week != null)
    .sort((a, b) => a.week.date.localeCompare(b.week.date) || a.skin.hole - b.skin.hole);

  const seasonEnd = seasonEndDate(weeks);
  const won = held.filter((row) => skinResult(row.skin, row.week, today, seasonEnd) === "won").length;
  const pending = held.filter((row) => skinResult(row.skin, row.week, today, seasonEnd) === "pending").length;

  return (
    <main id="content">
      <NeedsOk
        items={board.requests
          .filter(
            (request) =>
              request.status === "pending" &&
              owesOn(request).some((playerId) => team.players.some((player) => player.id === playerId)),
          )
          .map((request) => ({
            requestId: request.id,
            label: request.label,
            playerIds: owesOn(request).filter((playerId) =>
              team.players.some((player) => player.id === playerId),
            ),
          }))}
      />
      <PageHeader eyebrow={flight?.name ?? "Team"} title={team.name}>
        {team.players.length > 0 ? (
          <p>{team.players.map((player) => player.name).join(" · ")}</p>
        ) : team.note ? (
          <p>{team.note}</p>
        ) : null}
        {team.isGhost ? (
          <p>
            Always on the card. Never on the tee.
            <GhostChip />
          </p>
        ) : null}
        {team.excludeFromStandings ? <p>Not on the board.</p> : null}
      </PageHeader>

      <dl className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-line bg-raised px-3 py-3">
          <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Record</dt>
          <dd className="mt-1 font-display text-3xl leading-none text-cream">
            {summary.wins}–{summary.losses}–{summary.halves}
          </dd>
          <dd className="mt-1 text-[11px] text-muted">wins–losses–halves</dd>
        </div>
        <div className="rounded-xl border border-line bg-raised px-3 py-3">
          <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Points</dt>
          <dd className="mt-1 font-display text-3xl leading-none text-gold">{formatWeekPoints(summary.points)}</dd>
        </div>
        <div className="rounded-xl border border-line bg-raised px-3 py-3">
          <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Skins</dt>
          <dd className="mt-1">
            {team.excludeFromSkins ? (
              <span className="font-display text-2xl leading-none text-muted">Out</span>
            ) : (
              <SkinCount won={won} pending={pending} href="#skins" />
            )}
          </dd>
        </div>
      </dl>
      <p className="mt-3 text-xs leading-5 text-muted">
        Average net isn’t posted. The sheet only keeps the low net on each hole.
      </p>

      <section className="mt-8">
        <h2 className="font-display text-3xl leading-none text-cream">The card</h2>
        {card.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No matches on the sheet yet.</p>
        ) : (
          <ol className="mt-3 space-y-2">
            {card.map(({ match, week }) => {
              const other = opponent(match, team, teams);
              const scored = match.status === "completed" || match.status === "unfinished";
              const courseName = match.isParMatch ? week.parCourse : week.course;
              return (
                <li key={match.id} className="rounded-xl border border-line bg-raised px-3 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold">
                    {week.kind === "playoff" ? "Playoffs" : `Week ${week.weekNumber}`}
                    <span className="text-muted"> · {formatShortDate(week.date)}</span>
                  </p>
                  <p className="mt-1 text-cream">
                    vs{" "}
                    {other ? (
                      <TeamLink name={other.name} id={other.id} ghost={other.isGhost} />
                    ) : (
                      "Open"
                    )}
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    {scored ? (match.margin ?? "—") : "Not played"}
                    {" · "}
                    {scored ? `${formatWeekPoints(pointsFor(match, team))} pts` : "—"}
                    {courseName ? (
                      <>
                        {" · "}
                        <Link
                          href={coursePath(courseName)}
                          className="underline decoration-line/60 underline-offset-2 hover:text-gold"
                        >
                          {courseName}
                        </Link>
                      </>
                    ) : null}
                  </p>
                  {match.note ? <p className="mt-1 text-sm text-muted">{match.note}</p> : null}
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section className="mt-8">
        <h2 className="font-display text-3xl leading-none text-cream">Scorecards</h2>
        <p className="mt-3 text-sm leading-6 text-muted">
          Scorecards coming soon. Hole-by-hole team cards aren’t in the book yet.
        </p>
      </section>

      <section id="skins" className="mt-8 scroll-mt-28">
        <h2 className="font-display text-3xl leading-none text-cream">Skins</h2>
        {team.excludeFromSkins ? (
          <p className="mt-3 text-sm leading-6 text-muted">Out of the skins pot.</p>
        ) : held.length === 0 ? (
          <p className="mt-3 text-sm leading-6 text-muted">No skins on the sheet yet.</p>
        ) : (
          <>
            <p className="mt-2 text-sm leading-6 text-muted">
              Every hole where this team holds the low net.
              {pending > 0 ? " Pending skins against St Andrews aren’t won until the end of the season." : ""}
            </p>
            <ol className="mt-3 overflow-hidden rounded-xl border border-line bg-raised">
              {held.map(({ skin, week }) => {
                const par = parOn(courseByName(courses, skin.course), skin.hole);
                const result = skinResult(skin, week, today, seasonEnd);
                return (
                  <li key={skin.id} className="border-t border-line px-3 py-3 first:border-t-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold">
                      {week.kind === "playoff" ? "Playoffs" : `Week ${week.weekNumber}`}
                      <span className="text-muted"> · hole {skin.hole}</span>
                    </p>
                    <p className="mt-1 text-sm text-cream">
                      <Link
                        href={coursePath(skin.course)}
                        className="underline decoration-line/60 underline-offset-2 hover:text-gold"
                      >
                        {skin.course}
                      </Link>
                    </p>
                    <p className="mt-2 flex items-center justify-between gap-3 text-sm">
                      <span className="inline-flex items-center gap-2 text-cream">
                        <NetScore net={skin.lowestNet} par={par} />
                        <span className="text-muted">{par != null ? `par ${par}` : "par —"}</span>
                      </span>
                      <span className={result === "won" ? "font-medium text-cream" : "text-muted"}>
                        {result === "won" ? "Won" : result === "tied" ? "Tied" : "Pending"}
                      </span>
                    </p>
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </section>

      <p className="mt-6 text-sm">
        <Link href="/teams" className="font-medium text-gold">
          All teams
        </Link>
      </p>
    </main>
  );
}
