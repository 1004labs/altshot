import type { Skin, Team } from "@/lib/data/types";

function winnerLabel(skin: Skin, teams: Team[]): string {
  if (skin.status === "tied") return "Tied";
  if (skin.status === "awaiting") return "Awaiting";
  const team = teams.find((item) => item.id === skin.winnerTeamId);
  return team?.name ?? "Won";
}

export function SkinsTable({
  title,
  skins,
  teams,
}: {
  title: string;
  skins: Skin[];
  teams: Team[];
}) {
  const rows = [...skins].sort((a, b) => a.hole - b.hole);
  const course = rows[0]?.course;
  const awarded = rows.reduce((sum, skin) => sum + skin.skinAwarded, 0);

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-raised">
      <div className="flex items-end justify-between gap-3 px-3 pt-3 pb-2">
        <div>
          <h2 className="font-display text-2xl leading-none text-cream">{title}</h2>
          {course ? <p className="mt-1 text-sm text-muted">{course}</p> : null}
        </div>
        <p className="text-sm tabular-nums text-gold">
          {awarded} {awarded === 1 ? "skin" : "skins"}
        </p>
      </div>
      <table className="w-full text-left text-sm">
        <caption className="sr-only">
          {title} hole by hole. Ties win nothing and do not carry.
        </caption>
        <thead>
          <tr className="text-[11px] uppercase tracking-[0.12em] text-muted">
            <th scope="col" className="px-3 py-2 font-semibold">
              Hole
            </th>
            <th scope="col" className="px-2 py-2 text-center font-semibold">
              Net
            </th>
            <th scope="col" className="px-3 py-2 text-right font-semibold">
              Skin
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((skin) => {
            const label = winnerLabel(skin, teams);
            const quiet = skin.status !== "won";
            return (
              <tr key={skin.id}>
                <th scope="row" className="border-t border-line px-3 py-2.5 font-semibold tabular-nums text-gold">
                  {skin.hole}
                </th>
                <td className="border-t border-line px-2 py-2.5 text-center tabular-nums text-cream">
                  {skin.lowestNet ?? "—"}
                </td>
                <td
                  className={`border-t border-line px-3 py-2.5 text-right ${
                    quiet ? "text-muted" : "font-medium text-cream"
                  }`}
                >
                  {label}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
