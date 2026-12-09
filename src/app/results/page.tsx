import { redirect } from "next/navigation";
import { data, isLeagueConnected } from "@/lib/data";
import { NotConnected } from "@/components/NotConnected";
import { latestScoredWeek, weekSlug } from "@/lib/data/calendar";

export default async function ResultsIndex() {
  if (!isLeagueConnected()) return <NotConnected />;
  const [weeks, matches] = await Promise.all([data.getWeeks(), data.getMatches()]);
  const latest = latestScoredWeek(weeks, matches);
  redirect(latest ? `/results/${weekSlug(latest)}` : "/schedule");
}
