"use server";

import { updateTag } from "next/cache";
import { createLeagueClient, hasSupabaseEnv } from "@/lib/data/fetch-bundle";

export type SwapActionResult =
  | { ok: true; requestId?: string; status?: string; swapped?: boolean }
  | { ok: false; message: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const DESK =
  "The approval desk isn’t open yet. Nothing was sent, and nobody’s match moved.";

function friendly(error: { code?: string; message?: string }): string {
  const message = (error.message ?? "").toLowerCase();
  if (
    error.code === "42501" ||
    error.code === "PGRST202" ||
    error.code === "PGRST205" ||
    error.code === "PGRST204" ||
    message.includes("row-level security") ||
    message.includes("permission denied") ||
    message.includes("schema cache") ||
    message.includes("could not find") ||
    message.includes("function")
  ) {
    return DESK;
  }
  if (error.code === "23505" || message.includes("pending") || message.includes("duplicate")) {
    return "That match already has a request waiting.";
  }
  if (error.code === "22023") return "That vote doesn’t belong on this request.";
  return "That didn’t go through. Nothing moved.";
}

export async function createSwapRequest(input: {
  matchId: string;
  playerId: string;
  note: string;
  slotIds: string[];
}): Promise<SwapActionResult> {
  if (!hasSupabaseEnv()) return { ok: false, message: DESK };
  if (!UUID.test(input.matchId) || !UUID.test(input.playerId)) {
    return { ok: false, message: "Pick a player who’s actually in the match." };
  }
  const slotIds = [...new Set(input.slotIds)].filter((id) => UUID.test(id));
  if (slotIds.length < 1 || slotIds.length > 8) {
    return { ok: false, message: "Pick at least one bay, and no more than eight." };
  }
  const note = input.note.trim();
  if (note.length > 240) return { ok: false, message: "Keep the note under 240 characters." };

  const client = createLeagueClient();
  const { data, error } = await client.rpc("create_move_request", {
    p_match_id: input.matchId,
    p_player_id: input.playerId,
    p_note: note.length > 0 ? note : null,
    p_targets: slotIds.map((slotId, index) => ({ slot_id: slotId, sort_order: index })),
  });
  if (error) return { ok: false, message: friendly(error) };
  updateTag("move-board");
  updateTag("league");
  const body = (data ?? {}) as { request_id?: string; status?: string; swapped?: boolean };
  return { ok: true, requestId: body.request_id, status: body.status, swapped: body.swapped };
}

export async function castSwapVote(input: {
  requestId: string;
  playerId: string;
  targetId: string | null;
  decision: "approve" | "decline";
  comment: string;
}): Promise<SwapActionResult> {
  if (!hasSupabaseEnv()) return { ok: false, message: DESK };
  if (!UUID.test(input.requestId) || !UUID.test(input.playerId)) {
    return { ok: false, message: "Pick who you are first." };
  }
  if (input.targetId != null && !UUID.test(input.targetId)) {
    return { ok: false, message: "That option isn’t on the request." };
  }
  const comment = input.comment.trim();
  if (comment.length > 240) return { ok: false, message: "Keep the comment under 240 characters." };

  const client = createLeagueClient();
  const { data, error } = await client.rpc("cast_move_vote", {
    p_request_id: input.requestId,
    p_player_id: input.playerId,
    p_target_id: input.targetId,
    p_decision: input.decision,
    p_comment: comment.length > 0 ? comment : null,
  });
  if (error) return { ok: false, message: friendly(error) };
  updateTag("move-board");
  updateTag("league");
  const body = (data ?? {}) as { status?: string; swapped?: boolean };
  return { ok: true, status: body.status, swapped: body.swapped };
}
