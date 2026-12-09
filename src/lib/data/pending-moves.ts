import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { fetchPendingMoves } from "./fetch-moves";
import type { PendingMove } from "./types";

export async function loadPendingMoves(): Promise<PendingMove[]> {
  "use cache";
  cacheTag("moves");
  cacheLife({ stale: 30, revalidate: 30, expire: 60 * 60 });
  return fetchPendingMoves();
}
