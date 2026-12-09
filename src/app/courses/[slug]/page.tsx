import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NetScore } from "@/components/NetScore";
import { NotConnected } from "@/components/NotConnected";
import { PageHeader } from "@/components/PageHeader";
import { TeamLink } from "@/components/TeamLink";
import { data, isLeagueConnected } from "@/lib/data";
import { courseByName, statsForCourse } from "@/lib/data/course-stats";
import { formatNet, formatShortDate, formatYards } from "@/lib/data/format";
import { slugify } from "@/lib/data/slug";
import type { Course, Skin, Week } from "@/lib/data/types";
import { getLeagueToday } from "@/lib/today";

function courseNames(weeks: Week[], skins: Skin[], courses: Course[]): string[] {
  const names = new Set<string>();
  for (const week of weeks) {
    if (week.course) names.add(week.course);
    if (week.parCourse) names.add(week.parCourse);
  }
  for (const skin of skins) {
    if (skin.course) names.add(skin.course);
  }
  for (const course of courses) names.add(course.name);
  return [...names];
}

export async function generateStaticParams() {
  if (!isLeagueConnected()) return [{ slug: "preview" }];
  const [weeks, skins, courses] = await Promise.all([
    data.getWeeks(),
    data.getSkins(),
    data.getCourses(),
  ]);
  const params = courseNames(weeks, skins, courses).map((name) => ({ slug: slugify(name) }));
  return params.length > 0 ? params : [{ slug: "preview" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!isLeagueConnected()) return { title: "Course" };
  const [weeks, skins, courses] = await Promise.all([
    data.getWeeks(),
    data.getSkins(),
    data.getCourses(),
  ]);
  const name = courseNames(weeks, skins, courses).find((item) => slugify(item) === slug);
  return { title: name ?? "Course" };
}

export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
  if (!isLeagueConnected()) return <NotConnected />;
  const { slug } = await params;
  const [weeks, skins, courses, teams, today] = await Promise.all([
    data.getWeeks(),
    data.getSkins(),
    data.getCourses(),
    data.getTeams(),
    getLeagueToday(),
  ]);
  const name = courseNames(weeks, skins, courses).find((item) => slugify(item) === slug);
  if (!name) notFound();

  const course = courseByName(courses, name);
  const stats = statsForCourse(name, weeks, skins, course, today);
  const teamById = new Map(teams.map((team) => [team.id, team]));
  const showIndex = course?.holes.some((hole) => hole.strokeIndex != null) ?? false;

  return (
    <main id="content">
      <PageHeader eyebrow="Course" title={name}>
        {course?.officialName && course.officialName !== name ? <p>{course.officialName}</p> : null}
        {course?.location ? <p>{course.location}</p> : null}
        {!course ? (
          <p>Length, par, and rating aren’t loaded yet. The league numbers below still come off the card.</p>
        ) : null}
      </PageHeader>

      {course ? (
        <dl className="grid grid-cols-2 gap-2 text-sm">
          {course.ninePar != null ? (
            <div className="rounded-xl border border-line bg-raised px-3 py-3">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Back nine par</dt>
              <dd className="mt-1 font-display text-3xl leading-none text-cream">{course.ninePar}</dd>
            </div>
          ) : null}
          {course.nineYardage != null ? (
            <div className="rounded-xl border border-line bg-raised px-3 py-3">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Back nine</dt>
              <dd className="mt-1 font-display text-3xl leading-none text-cream">
                {formatYards(course.nineYardage)}
              </dd>
              <dd className="mt-1 text-[11px] text-muted">yards</dd>
            </div>
          ) : null}
          {course.totalPar != null ? (
            <div className="rounded-xl border border-line bg-raised px-3 py-3">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Course par</dt>
              <dd className="mt-1 font-display text-3xl leading-none text-cream">{course.totalPar}</dd>
            </div>
          ) : null}
          {course.totalYardage != null ? (
            <div className="rounded-xl border border-line bg-raised px-3 py-3">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
                {course.teeName ? `${course.teeName} tees` : "Length"}
              </dt>
              <dd className="mt-1 font-display text-3xl leading-none text-cream">
                {formatYards(course.totalYardage)}
              </dd>
              <dd className="mt-1 text-[11px] text-muted">yards</dd>
            </div>
          ) : null}
          {course.courseRating != null ? (
            <div className="rounded-xl border border-line bg-raised px-3 py-3">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Rating</dt>
              <dd className="mt-1 font-display text-3xl leading-none text-gold">{formatNet(course.courseRating)}</dd>
            </div>
          ) : null}
          {course.slope != null ? (
            <div className="rounded-xl border border-line bg-raised px-3 py-3">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Slope</dt>
              <dd className="mt-1 font-display text-3xl leading-none text-gold">{course.slope}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      {course?.ratingNote ? <p className="mt-3 text-xs leading-5 text-muted">{course.ratingNote}</p> : null}
      {course?.trackmanName ? (
        <p className="mt-2 text-sm text-muted">
          On Trackman as{" "}
          {course.trackmanUrl ? (
            <a
              href={course.trackmanUrl}
              className="text-cream underline decoration-line/60 underline-offset-2 hover:text-gold"
            >
              {course.trackmanName}
            </a>
          ) : (
            course.trackmanName
          )}
          .
        </p>
      ) : null}

      {course && course.holes.length > 0 ? (
        <section className="mt-8">
          <h2 className="font-display text-3xl leading-none text-cream">The back nine</h2>
          <p className="mt-2 text-sm text-muted">
            Holes 10–18{course.teeName ? `, ${course.teeName} tees` : ""}.
          </p>
          <table className="mt-3 w-full text-left text-sm">
            <thead>
              <tr className="text-[11px] uppercase tracking-[0.12em] text-muted">
                <th scope="col" className="px-2 py-2">Hole</th>
                <th scope="col" className="px-2 py-2 text-center">Par</th>
                <th scope="col" className="px-2 py-2 text-right">Yards</th>
                {showIndex ? (
                  <th scope="col" className="px-2 py-2 text-right">SI</th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {course.holes.map((hole) => (
                <tr key={hole.hole}>
                  <th scope="row" className="border-t border-line px-2 py-2 font-semibold tabular-nums text-gold">
                    {hole.hole}
                  </th>
                  <td className="border-t border-line px-2 py-2 text-center tabular-nums">{hole.par ?? "—"}</td>
                  <td className="border-t border-line px-2 py-2 text-right tabular-nums">
                    {hole.yardage != null ? formatYards(hole.yardage) : "—"}
                  </td>
                  {showIndex ? (
                    <td className="border-t border-line px-2 py-2 text-right tabular-nums text-muted">
                      {hole.strokeIndex ?? "—"}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      <section className="mt-8">
        <h2 className="font-display text-3xl leading-none text-cream">The league</h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          Low net is the best net posted on that hole. Average low net is those holes averaged.
          Birdie counts aren’t on the sheet.
        </p>
        {stats.length === 0 ? (
          <p className="mt-3 text-sm text-muted">This course isn’t on a week yet.</p>
        ) : (
          <div className="mt-4 space-y-4">
            {stats.map((stat) => (
              <article key={stat.week.id} className="rounded-xl border border-line bg-raised px-3 py-3">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold">
                  {stat.week.kind === "playoff" ? "Playoffs" : `Week ${stat.week.weekNumber}`}
                  <span className="text-muted">
                    {" · "}
                    {formatShortDate(stat.week.date)} · {stat.role}
                  </span>
                </p>
                {stat.posted === 0 ? (
                  <p className="mt-2 text-sm text-muted">Low nets aren’t posted.</p>
                ) : (
                  <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                    <div>
                      <dt className="text-muted">Low net</dt>
                      <dd className="font-semibold tabular-nums text-cream">
                        {stat.lowNet != null ? formatNet(stat.lowNet) : "—"}
                        {stat.lowHoles.length > 0 ? (
                          <span className="font-normal text-muted"> · hole {stat.lowHoles.join(", ")}</span>
                        ) : null}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted">Average low net</dt>
                      <dd className="font-semibold tabular-nums text-cream">
                        {stat.averageLowNet != null ? stat.averageLowNet.toFixed(1) : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted">Skins won</dt>
                      <dd className="font-semibold tabular-nums text-cream">{stat.skinsWon}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Holes pending</dt>
                      <dd className="font-semibold tabular-nums text-cream">{stat.holesPending}</dd>
                    </div>
                    {stat.underPar != null ? (
                      <div>
                        <dt className="text-muted">Low nets under par</dt>
                        <dd className="font-semibold tabular-nums text-cream">{stat.underPar}</dd>
                      </div>
                    ) : null}
                  </dl>
                )}
                {stat.posted > 0 ? (
                  <ol className="mt-3 border-t border-line">
                    {stat.holes.map((hole) => {
                      const holder = hole.holderId ? teamById.get(hole.holderId) : undefined;
                      return (
                        <li
                          key={hole.hole}
                          className="flex items-center justify-between gap-3 border-b border-line py-2 text-sm last:border-b-0"
                        >
                          <span className="tabular-nums text-gold">{hole.hole}</span>
                          <NetScore net={hole.net} par={hole.par} />
                          <span className="min-w-0 flex-1 text-right">
                            {holder ? (
                              <TeamLink name={holder.name} id={holder.id} ghost={holder.isGhost} />
                            ) : (
                              <span className="text-muted">—</span>
                            )}
                          </span>
                          <span className={hole.result === "won" ? "text-cream" : "text-muted"}>
                            {hole.result === "won" ? "Won" : hole.result === "tied" ? "Tied" : "Pending"}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </section>

      {course?.sourceUrl ? (
        <p className="mt-6 text-xs leading-5 text-muted">
          Scorecard source:{" "}
          <a
            href={course.sourceUrl}
            className="text-cream underline decoration-line/60 underline-offset-2 hover:text-gold"
          >
            {course.sourceNote ?? course.sourceUrl}
          </a>
        </p>
      ) : null}

      <p className="mt-4 text-sm">
        <Link href="/schedule" className="font-medium text-gold">
          The season
        </Link>
      </p>
    </main>
  );
}
