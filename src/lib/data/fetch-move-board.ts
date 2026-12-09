import { createLeagueClient, hasSupabaseEnv } from "./fetch-bundle";
import { assembleRequests, type MoveEventView, type MoveRequestView } from "@/lib/moves/board";
import type { Match, Team } from "./types";

export type MoveBoard = {
  /** False when 0004 has not been applied. The page still renders. */
  available: boolean;
  requests: MoveRequestView[];
  events: MoveEventView[];
};

const EMPTY: MoveBoard = { available: false, requests: [], events: [] };

/**
 * Swap-approval board. A missing table or a locked policy is an empty board,
 * not a crash. time_change_requests from 0003 is left alone.
 */
export async function fetchMoveBoard(teams: Team[], matches: Match[]): Promise<MoveBoard> {
  if (!hasSupabaseEnv()) return EMPTY;
  const client = createLeagueClient();
  const [requests, targets, votes, events] = await Promise.all([
    client.from("move_requests").select("id, match_id, from_slot_id, requester_player_id, note, status, created_at"),
    client.from("move_request_targets").select("id, request_id, slot_id, opponent_match_id, is_empty, status, sort_order"),
    client.from("move_request_votes").select("request_id, target_id, player_id, decision, comment"),
    client.from("move_request_events").select("id, request_id, kind, detail, created_at"),
  ]);
  if (requests.error || targets.error || votes.error || events.error) return EMPTY;
  return {
    available: true,
    requests: assembleRequests(requests.data ?? [], targets.data ?? [], votes.data ?? [], teams, matches),
    events: (events.data ?? []).map((row) => ({
      id: String(row.id),
      requestId: String(row.request_id),
      kind: String(row.kind),
      detail: row.detail == null ? null : String(row.detail),
      createdAt: String(row.created_at),
    })),
  };
}
