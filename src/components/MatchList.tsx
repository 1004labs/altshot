import { formatTeeTime } from "@/lib/data/format";
import type { PresentedMatch, Side } from "@/lib/present";
import { GhostChip } from "./GhostChip";
import { TeamLink } from "./TeamLink";

function SideName({
  side,
  dim,
  align,
}: {
  side: Side;
  dim: boolean;
  align: "left" | "right";
}) {
  return (
    <span className={`block min-w-0 break-words leading-5 ${align === "right" ? "text-right" : "text-left"} ${dim ? "text-muted" : "font-medium text-cream"}`}>
      <TeamLink name={side.name} id={side.id} ghost={side.isGhost} />
      {side.isGhost ? <GhostChip /> : null}
      {side.excluded ? (
        <span className="mt-0.5 block text-[11px] font-normal uppercase tracking-[0.12em] text-muted">
          Unknown
        </span>
      ) : null}
    </span>
  );
}

function ResultRow({ match }: { match: PresentedMatch }) {
  const showMargin = match.status === "completed" || match.status === "unfinished";
  const margin = showMargin ? (match.margin ?? "—") : "vs";
  const quiet = match.status === "unfinished";
  const dimA = quiet || match.winner === "b";
  const dimB = quiet || match.winner === "a";

  return (
    <div
      className={`rounded-xl border px-3 py-3 ${
        match.isParMatch ? "border-gold/70 bg-olive-deep" : "border-line bg-raised"
      }`}
    >
      {match.flightTag ? (
        <p
          className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-gold"
          aria-label={match.flightName ?? match.flightTag ?? undefined}
        >
          <span aria-hidden="true">{match.flightTag}</span>
        </p>
      ) : null}
      {match.isParMatch ? (
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-gold">
          PAR match
        </p>
      ) : null}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        {match.sideA ? <SideName side={match.sideA} dim={dimA} align="left" /> : <span />}
        <span className="text-center text-sm font-semibold tabular-nums text-gold">{margin}</span>
        {match.sideB ? <SideName side={match.sideB} dim={dimB} align="right" /> : <span />}
      </div>
      {match.note ? <p className="mt-2 text-sm text-muted">{match.note}</p> : null}
      {match.bay ? <p className="mt-1 text-xs uppercase tracking-[0.14em] text-muted">{match.bay}</p> : null}
    </div>
  );
}

function OpenRow({ match }: { match: PresentedMatch }) {
  return (
    <div className="rounded-xl border border-dashed border-gold/60 px-3 py-3">
      <p className="font-display text-2xl text-gold">Open</p>
      <p className="mt-1 text-sm text-muted">
        {match.note && match.note !== "Open bay"
          ? match.note
          : "Empty bay. If the ghost match moves up, this is the chair."}
      </p>
    </div>
  );
}

function Stack({ matches }: { matches: PresentedMatch[] }) {
  return (
    <div className="space-y-2">
      {matches.map((match) =>
        match.isOpen ? <OpenRow key={match.id} match={match} /> : <ResultRow key={match.id} match={match} />,
      )}
    </div>
  );
}

export function MatchList({
  matches,
  timedHint,
}: {
  matches: PresentedMatch[];
  timedHint?: string;
}) {
  const timed = matches.some((match) => match.time);
  if (!timed) {
    const field = matches.filter((match) => !match.isParMatch);
    const par = matches.filter((match) => match.isParMatch);
    return (
      <div className="space-y-5">
        {field.length > 0 ? (
          <section>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted">The field</h2>
            <Stack matches={field} />
          </section>
        ) : null}
        {par.length > 0 ? (
          <section>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-gold">
              Against the ghost
            </h2>
            <Stack matches={par} />
          </section>
        ) : null}
      </div>
    );
  }

  const groups = new Map<string, PresentedMatch[]>();
  for (const match of matches) {
    const key = match.time ?? "unscheduled";
    const list = groups.get(key) ?? [];
    list.push(match);
    groups.set(key, list);
  }

  return (
    <div className="space-y-5">
      {timedHint ? <p className="text-sm text-muted">{timedHint}</p> : null}
      {[...groups.entries()].map(([time, group]) => {
        const tee = time === "unscheduled" ? null : formatTeeTime(time);
        return (
          <section key={time}>
            {tee ? (
              <h2 className="mb-2 font-display text-3xl leading-none text-gold">
                {tee.clock}{" "}
                <span className="text-base tracking-[0.14em] text-muted">{tee.meridiem}</span>
              </h2>
            ) : null}
            <Stack matches={group} />
          </section>
        );
      })}
    </div>
  );
}
