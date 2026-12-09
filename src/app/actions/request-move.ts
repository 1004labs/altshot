"use server";

import { updateTag } from "next/cache";
import { createLeagueClient, hasSupabaseEnv } from "@/lib/data/fetch-bundle";

export type RequestMoveResult = { ok: true } | { ok: false; message: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const DESK_CLOSED =
  "The request desk isn’t open yet. Nothing was sent, and the card didn’t move.";

function friendly(error: { code?: string; message?: string }): string {
  const message = (error.message ?? "").toLowerCase();
  if (
    error.code === "42501" ||
    error.code === "PGRST205" ||
    error.code === "PGRST204" ||
    message.includes("row-level security") ||
    message.includes("permission denied") ||
    message.includes("schema cache") ||
    message.includes("could not find")
  ) {
    return DESK_CLOSED;
  }
  if (error.code === "23505" || message.includes("duplicate") || message.includes("unique")) {
    return "There’s already a pending request for that move.";
  }
  return "That didn’t go through. Nothing moved.";
}

/**
 * Files a pending time-change request with the anon key.
 * Does not update the match. A swap files a second pending row.
 */
export async function requestTimeChange(input: {
  matchId: string;
  fromSlotId: string;
  toSlotId: string;
  requesterName: string;
  note: string;
}): Promise<RequestMoveResult> {
  if (!hasSupabaseEnv()) return { ok: false, message: DESK_CLOSED };

  const name = input.requesterName.trim().replace(/\s+/g, " ");
  const note = input.note.trim();
  if (!UUID.test(input.matchId) || !UUID.test(input.fromSlotId) || !UUID.test(input.toSlotId)) {
    return { ok: false, message: "That bay isn’t on the card." };
  }
  if (input.fromSlotId === input.toSlotId) {
    return { ok: false, message: "That’s the bay it’s already in." };
  }
  if (name.length < 1 || name.length > 60) {
    return { ok: false, message: "Put a name on it. Sixty characters is the limit." };
  }
  if (note.length > 240) {
    return { ok: false, message: "The note’s a bit long. Keep it under 240 characters." };
  }

  const client = createLeagueClient();
  const [{ data: match, error: matchError }, { data: slots, error: slotError }, { data: occupants, error: occupantError }] =
    await Promise.all([
      client.from("matches").select("id, slot_id, week_id").eq("id", input.matchId).maybeSingle(),
      client.from("slots").select("id, week_id").in("id", [input.fromSlotId, input.toSlotId]),
      client.from("matches").select("id, slot_id").eq("slot_id", input.toSlotId),
    ]);

  if (matchError || slotError || occupantError || !match) {
    return { ok: false, message: "Couldn’t read the tee sheet. Nothing was sent." };
  }
  if (match.slot_id !== input.fromSlotId) {
    return { ok: false, message: "That match isn’t in that bay anymore. Nothing was sent." };
  }
  const origin = slots?.find((slot) => slot.id === input.fromSlotId);
  const target = slots?.find((slot) => slot.id === input.toSlotId);
  if (!origin || !target || origin.week_id !== target.week_id || origin.week_id !== match.week_id) {
    return { ok: false, message: "Those bays aren’t on the same night. Nothing was sent." };
  }

  const rows: {
    match_id: string;
    from_slot_id: string;
    to_slot_id: string;
    requester_name: string;
    note: string | null;
  }[] = [
    {
      match_id: input.matchId,
      from_slot_id: input.fromSlotId,
      to_slot_id: input.toSlotId,
      requester_name: name,
      note: note.length > 0 ? note : null,
    },
  ];

  const other = (occupants ?? []).find((item) => item.id !== input.matchId);
  if (other?.slot_id === input.toSlotId) {
    rows.push({
      match_id: other.id,
      from_slot_id: input.toSlotId,
      to_slot_id: input.fromSlotId,
      requester_name: name,
      note: note.length > 0 ? note : null,
    });
  }

  const { error } = await client.from("time_change_requests").insert(rows).select("id");
  if (error) return { ok: false, message: friendly(error) };

  updateTag("moves");
  return { ok: true };
}
