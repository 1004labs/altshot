import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Cooking } from "@/components/Cooking";
import { PageHeader } from "@/components/PageHeader";
import { SkinsTable } from "@/components/SkinsTable";
import { WeekSwitcher } from "@/components/WeekSwitcher";
import { data, isLeagueConnected } from "@/lib/data";
import { NotConnected } from "@/components/NotConnected";
import { weekStaticParams } from "@/lib/week-params";
import { findWeekBySlug } from "@/lib/data/calendar";
import { formatWeekSpan } from "@/lib/data/format";
import type { Skin, Team, Week } from "@/lib/data/types";

export async function generateStaticParams() {
  return weekStaticParams();
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ week: string }>;
}): Promise<Metadata> {
  const { week } = await params;
  return { title: week === "playoffs" ? "Playoff skins" : `Week ${week} skins` };
}

function sweepLine(skins: Skin[], teams: Team[], weeks: Week[]): string | null {
  const byWeek = new Map<string, Skin[]>();
  for (const skin of skins) {
    const list = byWeek.get(skin.weekId) ?? [];
    list.push(skin);
    byWeek.set(skin.weekId, list);
  }
  for (const [weekId, rows] of byWeek) {
    const groups = new Map<string, Skin[]>();
    for (const skin of rows) {
      const key = skin.courseType;
      const list = groups.get(key) ?? [];
      list.push(skin);
      groups.set(key, list);
    }
    for (const group of groups.values()) {
      const won = group.filter((skin) => skin.status === "won" && skin.winnerTeamId);
      const winners = new Set(won.map((skin) => skin.winnerTeamId));
      if (won.length === group.length && won.length > 1 && winners.size === 1) {
        const team = teams.find((item) => item.id === won[0]?.winnerTeamId);
        const week = weeks.find((item) => item.id === weekId);
        if (!team || !week?.weekNumber) continue;
        return `${team.name} swept all ${won.length} on ${group[0]?.course} in week ${week.weekNumber}. One real team on that course will do that.`;
      }
    }
  }
  return null;
}

export default async function SkinsWeekPage({
  params,
}: {
  params: Promise<{ week: string }>;
}) {
  if (!isLeagueConnected()) return <NotConnected />;
  const { week: slug } = await params;
  const [weeks, teams, skins, tally] = await Promise.all([
    data.getWeeks(),
    data.getTeams(),
    data.getSkins(),
    data.getSkinTally(),
  ]);
  const week = findWeekBySlug(weeks, slug);
  if (!week) notFound();

  const weekSkins = skins.filter((skin) => skin.weekId === week.id);
  const regular = weekSkins.filter((skin) => skin.courseType === "regular");
  const par = weekSkins.filter((skin) => skin.courseType === "par");
  const sweep = sweepLine(skins, teams, weeks);
  const title = week.kind === "playoff" ? "Playoffs" : `Week ${week.weekNumber}`;

  return (
    <main id="content">
      <PageHeader eyebrow="Skins" title={title}>
        <p>{formatWeekSpan(week.date, week.endDate)}</p>
        <p>
          Low net takes the hole. A tie pays nobody, and it doesn’t carry. The field and the PAR
          course are separate pots.
        </p>
      </PageHeader>
      <WeekSwitcher weeks={weeks} active={slug} basePath="/skins" />

      {weekSkins.length === 0 ? (
        <Cooking detail="The skins sheet isn’t up. The holes can wait." />
      ) : (
        <div className="space-y-4">
          {regular.length > 0 ? <SkinsTable title="The field" skins={regular} teams={teams} /> : null}
          {par.length > 0 ? <SkinsTable title="PAR course" skins={par} teams={teams} /> : null}
        </div>
      )}

      <section className="mt-8">
        <h2 className="font-display text-3xl leading-none text-cream">Season count</h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          Skins per team, field and PAR course added up. PAR stays out of the pot. Payout
          amounts live with the shop.
        </p>
        {sweep ? <p className="mt-2 text-sm leading-6 text-cream">{sweep}</p> : null}
        <ol className="mt-4 overflow-hidden rounded-xl border border-line bg-raised">
          {tally.map((row) => (
            <li
              key={row.teamId}
              className="flex items-baseline justify-between gap-3 border-t border-line px-3 py-2 first:border-t-0"
            >
              <span className={row.skins === 0 ? "text-muted" : "text-cream"}>{row.teamName}</span>
              <span className={`tabular-nums ${row.skins === 0 ? "text-muted" : "font-semibold text-gold"}`}>
                {row.skins}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
