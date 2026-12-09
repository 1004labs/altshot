import Link from "next/link";
import type { ReactNode } from "react";
import { coursePath } from "@/lib/data/slug";
import { formatNet, formatYards } from "@/lib/data/format";
import type { Course } from "@/lib/data/types";

function facts(course: Course): string[] {
  const lines: string[] = [];
  if (course.location) lines.push(course.location);
  const nine: string[] = [];
  if (course.ninePar != null) nine.push(`par ${course.ninePar}`);
  if (course.nineYardage != null) nine.push(`${formatYards(course.nineYardage)} yards`);
  if (nine.length) lines.push(`Back nine · ${nine.join(" · ")}`);
  const card: string[] = [];
  if (course.teeName) card.push(`${course.teeName} tees`);
  if (course.totalYardage != null) card.push(`${formatYards(course.totalYardage)} yards`);
  if (course.totalPar != null) card.push(`par ${course.totalPar}`);
  if (course.courseRating != null || course.slope != null) {
    const rating = course.courseRating != null ? formatNet(course.courseRating) : "—";
    const slope = course.slope != null ? String(course.slope) : "—";
    card.push(`${rating} / ${slope}`);
  }
  if (card.length) lines.push(card.join(" · "));
  return lines;
}

export function CourseFacts({
  label,
  name,
  course,
  trailing,
}: {
  label: string;
  name: string | null;
  course: Course | undefined;
  trailing?: ReactNode;
}) {
  if (!name) {
    return (
      <p>
        <span className="text-muted">{label} · </span>
        Course still with the shop.
      </p>
    );
  }

  const lines = course ? facts(course) : [];
  return (
    <div>
      <p>
        <span className="text-muted">{label} · </span>
        <Link
          href={coursePath(name)}
          className="font-medium text-cream underline decoration-line/60 underline-offset-2 hover:text-gold"
        >
          {name}
        </Link>
        {trailing ? <span className="text-muted"> · {trailing}</span> : null}
      </p>
      {lines.map((line) => (
        <p key={line} className="text-muted">
          {line}
        </p>
      ))}
    </div>
  );
}
