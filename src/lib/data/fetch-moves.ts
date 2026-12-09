import { createLeagueClient, hasSupabaseEnv } from "./fetch-bundle";
import type { PendingMove } from "./types";

/**
 * Pending move requests. Any failure (table locked, 0003 not applied yet)
 * is an empty list so the board still renders.
 */
export async function fetchPendingMoves(): Promise<PendingMove[]> {
  if (!hasSupabaseEnv()) return [];
  const client = createLeagueClient();
  const { data, error } = await client
    .from("time_change_requests")
    .select("id, match_id, from_slot_id, to_slot_id, status, created_at, requester_label")
    .eq("status", "pending")
    .order("created_at", { ascending: true });
  if (error || !data) return [];
  return data.map((row) => ({
    id: String(row.id),
    matchId: String(row.match_id),
    fromSlotId: row.from_slot_id == null ? null : String(row.from_slot_id),
    toSlotId: row.to_slot_id == null ? null : String(row.to_slot_id),
    createdAt: String(row.created_at),
    requesterLabel: row.requester_label == null ? null : String(row.requester_label),
  }));
}
