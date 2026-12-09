import { data, isLeagueConnected } from "@/lib/data";
import { weekSlug } from "@/lib/data/calendar";

/**
 * generateStaticParams for the /results/[week] and /skins/[week] routes.
 * Without a database there are no weeks, and Cache Components wants at least
 * one param, so hand it a placeholder. Each page shows the
 * "not connected" state instead of rendering it.
 */
export async function weekStaticParams(): Promise<{ week: string }[]> {
  if (!isLeagueConnected()) return [{ week: "1" }];
  const weeks = await data.getWeeks();
  return weeks.map((week) => ({ week: weekSlug(week) }));
}
