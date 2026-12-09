import type { SkinResult } from "@/lib/data/skin-status";
import { skinHolderId, skinResult } from "@/lib/data/skin-status";
import { coursePath } from "@/lib/data/slug";
import type { Skin, Team, Week } from "@/lib/data/types";
import Link from "next/link";
import { NetScore } from "./NetScore";
import { TeamLink } from "./TeamLink";

function resultLabel(result: SkinResult): string {
  if (result === "tied") return "Tied";
  if (result === "pending") return "Pending";
  return "Won";
}

export function SkinsTable({
  title,
  skins,
  teams,
  pars,
  week,
  today,
  seasonEnd,
}: {
  title: string;
  skins: Skin[];
  teams: Team[];
  pars: ReadonlyMap<number, number>;
  week: Week;
  today: string;
  seasonEnd: string | null;
}) {
  const rows = [...skins].sort((a, b) => a.hole - b.hole);
  const course = rows[0]?.course;
  const awarded = rows.filter((skin) => skinResult(skin, week, today, seasonEnd) === "won").length;
  const teamById = new Map(teams.map((team) => [team.id, team]));

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-raised">
      <div className="flex items-end justify-between gap-3 px-3 pt-3 pb-2">
        <div>
          <h2 className="font-display text-2xl leading-none text-cream">{title}</h2>
          {course ? (
            <p className="mt-1 text-sm text-muted">
              <Link
                href={coursePath(course)}
                className="underline decoration-line/60 underline-offset-2 hover:text-gold"
              >
                {course}
              </Link>
            </p>
          ) : null}
        </div>
        <p className="text-sm tabular-nums text-gold">
          {awarded} {awarded === 1 ? "skin" : "skins"}
        </p>
      </div>
      <table className="w-full table-fixed text-left text-sm">
        <caption className="sr-only">
          {title} hole by hole. Net is the low net. A circle is under par, a square is over par.
          Ties win nothing and do not carry. Pending is not a win.
        </caption>
        <colgroup>
          <col className="w-11" />
          <col className="w-11" />
          <col className="w-14" />
          <col />
          <col className="w-[4.75rem]" />
        </colgroup>
        <thead>
          <tr className="text-[11px] uppercase tracking-[0.12em] text-muted">
            <th scope="col" className="px-2 py-2 font-semibold">
              Hole
            </th>
            <th scope="col" className="px-1 py-2 text-center font-semibold">
              Par
            </th>
            <th scope="col" className="px-1 py-2 text-center font-semibold">
              Net
            </th>
            <th scope="col" className="px-2 py-2 font-semibold">
              Team
            </th>
            <th scope="col" className="px-2 py-2 text-right font-semibold">
              Skin
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((skin) => {
            const result = skinResult(skin, week, today, seasonEnd);
            const holderId = skinHolderId(skin);
            const holder = holderId ? teamById.get(holderId) : undefined;
            const par = pars.get(skin.hole) ?? null;
            const quiet = result !== "won";
            return (
              <tr key={skin.id}>
                <th scope="row" className="border-t border-line px-2 py-2.5 font-semibold tabular-nums text-gold">
                  {skin.hole}
                </th>
                <td className="border-t border-line px-1 py-2.5 text-center tabular-nums text-cream">
                  {par ?? "—"}
                </td>
                <td className="border-t border-line px-1 py-2.5 text-center text-cream">
                  <NetScore net={skin.lowestNet} par={par} />
                </td>
                <td className="border-t border-line px-2 py-2.5 text-cream">
                  {holder ? (
                    <TeamLink name={holder.name} id={holder.id} ghost={holder.isGhost} />
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
                <td
                  className={`border-t border-line px-2 py-2.5 text-right ${
                    quiet ? "text-muted" : "font-medium text-cream"
                  }`}
                >
                  {resultLabel(result)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
