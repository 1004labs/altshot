import Link from "next/link";
import { weekSlug } from "@/lib/data/calendar";
import type { Week } from "@/lib/data/types";

export function WeekSwitcher({
  weeks,
  active,
  basePath,
}: {
  weeks: Week[];
  active: string;
  basePath: string;
}) {
  return (
    <div className="nav-scroll -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1">
      {weeks.map((week) => {
        const slug = weekSlug(week);
        const on = slug === active;
        const label = week.kind === "playoff" ? "Playoffs" : `Wk ${week.weekNumber}`;
        return (
          <Link
            key={week.id}
            href={`${basePath}/${slug}`}
            aria-current={on ? "page" : undefined}
            className={
              on
                ? "shrink-0 rounded-full bg-gold px-3 py-1.5 text-sm font-semibold text-ink"
                : "shrink-0 rounded-full border border-line px-3 py-1.5 text-sm text-cream"
            }
          >
            {label}
          </Link>
        );
      })}
    </div>
  );
}
