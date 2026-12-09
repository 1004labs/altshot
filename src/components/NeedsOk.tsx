"use client";

import Link from "next/link";
import { usePlayerId } from "./PlayerPicker";

export function NeedsOk({
  items,
}: {
  items: { requestId: string; label: string; playerIds: string[] }[];
}) {
  const [playerId] = usePlayerId();
  if (!playerId) return null;
  const mine = items.filter((item) => item.playerIds.includes(playerId));
  if (mine.length === 0) return null;
  return (
    <div className="mb-4 rounded-xl border border-amber-400/70 bg-amber-400/10 px-3 py-3 text-sm leading-6">
      <p className="font-semibold text-amber-200">Needs your OK</p>
      <ul className="mt-1 space-y-1">
        {mine.map((item) => (
          <li key={item.requestId}>
            <Link href={`/requests/${item.requestId}`} className="text-gold underline underline-offset-2">
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
