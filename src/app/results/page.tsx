import { redirect } from "next/navigation";
import { data } from "@/lib/data";
import { latestScoredWeek, weekSlug } from "@/lib/data/calendar";

export default async function ResultsIndex() {
  const [weeks, matches] = await Promise.all([data.getWeeks(), data.getMatches()]);
  const latest = latestScoredWeek(weeks, matches);
  redirect(latest ? `/results/${weekSlug(latest)}` : "/schedule");
}
