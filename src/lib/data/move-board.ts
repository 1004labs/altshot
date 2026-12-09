import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { fetchLeagueBundle } from "./fetch-bundle";
import { fetchMoveBoard, type MoveBoard } from "./fetch-move-board";

export async function loadMoveBoard(): Promise<MoveBoard> {
  "use cache";
  cacheTag("move-board");
  cacheLife({ stale: 30, revalidate: 30, expire: 60 * 60 });
  const bundle = await fetchLeagueBundle();
  return fetchMoveBoard(bundle.teams, bundle.matches);
}

export type { MoveBoard };
