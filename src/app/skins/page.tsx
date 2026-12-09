import { redirect } from "next/navigation";
import { data, isLeagueConnected } from "@/lib/data";
import { NotConnected } from "@/components/NotConnected";
import { weekSlug } from "@/lib/data/calendar";

export default async function SkinsIndex() {
  if (!isLeagueConnected()) return <NotConnected />;
  const [weeks, skins] = await Promise.all([data.getWeeks(), data.getSkins()]);
  const withSkins = weeks
    .filter((week) => skins.some((skin) => skin.weekId === week.id))
    .sort((a, b) => (a.weekNumber ?? 0) - (b.weekNumber ?? 0));
  const latest = withSkins.at(-1);
  redirect(latest ? `/skins/${weekSlug(latest)}` : "/schedule");
}
