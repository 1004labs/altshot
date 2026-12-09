"use client";

import { useState } from "react";
import { formatTotal, formatWeekPoints } from "@/lib/data/format";
import type { StandingRow, StandingWeek } from "@/lib/data/types";
import { GhostChip } from "./GhostChip";

type SortKey = "rank" | "team" | "total" | `w${number}`;

export function StandingsTable({
  flightName,
  weeks,
  rows,
}: {
  flightName: string;
  weeks: StandingWeek[];
  rows: StandingRow[];
}) {
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({
    key: "rank",
    dir: "asc",
  });

  function toggle(key: SortKey) {
    setSort((current) => {
      if (current.key !== key) {
        const dir = key === "team" || key === "rank" ? "asc" : "desc";
        return { key, dir };
      }
      return { key, dir: current.dir === "asc" ? "desc" : "asc" };
    });
  }

  const sorted = [...rows].sort((a, b) => {
    const dir = sort.dir === "asc" ? 1 : -1;
    const value = (row: StandingRow): number | string => {
      if (sort.key === "rank") return row.rank;
      if (sort.key === "team") return row.teamName;
      if (sort.key === "total") return row.total;
      const index = Number(sort.key.slice(1));
      return row.weeklyPoints[index] ?? 0;
    };
    const left = value(a);
    const right = value(b);
    if (typeof left === "string" && typeof right === "string") {
      const byName = left.localeCompare(right) * dir;
      return byName || a.rank - b.rank;
    }
    if (left === right) return a.teamName.localeCompare(b.teamName);
    return ((left as number) - (right as number)) * dir;
  });

  function ariaSort(key: SortKey): "ascending" | "descending" | "none" {
    if (sort.key !== key) return "none";
    return sort.dir === "asc" ? "ascending" : "descending";
  }

  function marker(key: SortKey) {
    if (sort.key !== key) return "";
    return sort.dir === "asc" ? " ↑" : " ↓";
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[22rem] border-separate border-spacing-0 text-left text-sm">
        <caption className="sr-only">
          {flightName} standings. Ties share a rank. Tiebreaker is head-to-head, display only.
        </caption>
        <thead>
          <tr className="text-[11px] uppercase tracking-[0.12em] text-muted">
            <th
              scope="col"
              aria-sort={sort.key === "rank" || sort.key === "team" ? ariaSort(sort.key) : "none"}
              className="sticky left-0 z-10 bg-raised py-2 pl-3 pr-2 text-left"
            >
              <button type="button" onClick={() => toggle("rank")} className="mr-2 font-semibold">
                #{marker("rank")}
              </button>
              <button type="button" onClick={() => toggle("team")} className="font-semibold">
                Team{marker("team")}
              </button>
            </th>
            {weeks.map((week, index) => {
              const key = `w${index}` as const;
              return (
                <th key={week.label} scope="col" aria-sort={ariaSort(key)} className="px-1 py-2 text-center">
                  <button type="button" onClick={() => toggle(key)} className="font-semibold" title={week.date}>
                    {week.label}
                    {marker(key)}
                  </button>
                </th>
              );
            })}
            <th scope="col" aria-sort={ariaSort("total")} className="px-3 py-2 text-center">
              <button type="button" onClick={() => toggle("total")} className="font-semibold">
                Tot{marker("total")}
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => (
            <tr key={row.teamId} className="text-cream">
              <th
                scope="row"
                className="sticky left-0 z-10 max-w-[11.5rem] border-t border-line bg-raised py-2.5 pl-3 pr-2 text-left font-medium"
              >
                <span className="mr-2 tabular-nums text-gold">{row.rank}</span>
                <span className={row.isGhost ? "italic" : undefined}>{row.teamName}</span>
                {row.isGhost ? <GhostChip /> : null}
                {row.tied ? <span className="ml-1 text-[11px] font-normal normal-case tracking-normal text-muted">tied</span> : null}
              </th>
              {row.weeklyPoints.map((points, index) => (
                <td
                  key={`${row.teamId}-${index}`}
                  className={`border-t border-line px-1 py-2.5 text-center tabular-nums ${
                    points === 0 ? "text-muted" : "text-cream"
                  }`}
                >
                  {formatWeekPoints(points)}
                </td>
              ))}
              <td className="border-t border-line px-3 py-2.5 text-center font-semibold tabular-nums text-cream">
                {formatTotal(row.total)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
