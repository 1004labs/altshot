"use client";

import { useState } from "react";
import { castSwapVote } from "@/app/actions/swap-requests";
import type { MovePlayer, MoveRequestView } from "@/lib/moves/board";
import { owesOn, progressPair, requestVotes } from "@/lib/moves/board";
import { sideTally } from "@/lib/moves/resolve";
import { PlayerPicker, usePlayerId } from "./PlayerPicker";

export function RequestVotes({
  request,
  players,
  slotLabel,
}: {
  request: MoveRequestView;
  players: MovePlayer[];
  slotLabel: (slotId: string) => string;
}) {
  const [playerId, choose] = usePlayerId();
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const owes = new Set(owesOn(request));
  const own = sideTally(
    request.ownVoterIds,
    requestVotes(request).filter((vote) => vote.targetId == null),
    [request.requesterPlayerId],
  );

  async function vote(targetId: string | null, decision: "approve" | "decline") {
    if (!playerId || busy) return;
    setBusy(true);
    setMessage(null);
    const result = await castSwapVote({
      requestId: request.id,
      playerId,
      targetId,
      decision,
      comment,
    });
    setBusy(false);
    setMessage(result.ok ? (result.swapped ? "Swapped. The card moved." : "Vote’s in.") : result.message);
  }

  return (
    <div className="space-y-4">
      <PlayerPicker players={players} value={playerId} onChange={choose} />
      <label className="block text-sm">
        Comment, if you want one
        <textarea
          maxLength={240}
          rows={2}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          className="mt-1 w-full rounded-lg border border-line bg-olive-deep px-3 py-2 text-cream"
        />
      </label>
      <section className="rounded-xl border border-line bg-raised px-3 py-3">
        <h2 className="text-sm font-semibold text-cream">Their own match · {own.approved}/{own.required}</h2>
        <VoteList votes={request.ownVotes} players={players} />
        {playerId && owes.has(playerId) && request.ownVoterIds.includes(playerId) ? (
          <VoteButtons busy={busy} onVote={(decision) => vote(null, decision)} />
        ) : null}
      </section>
      {request.targets.map((target) => (
        <section key={target.id} className="rounded-xl border border-line bg-raised px-3 py-3">
          <h2 className="text-sm font-semibold text-cream">
            {slotLabel(target.slotId)} · {target.status} · {progressPair(request, target)}
          </h2>
          <p className="mt-1 text-xs text-muted">
            {target.isEmpty ? "Empty bay. Only the requester’s match has to agree." : "The match already in this bay has to agree too."}
          </p>
          <VoteList votes={target.votes} players={players} />
          {playerId && target.status === "pending" && !target.isEmpty && target.voterIds.includes(playerId) ? (
            <VoteButtons busy={busy} onVote={(decision) => vote(target.id, decision)} />
          ) : null}
        </section>
      ))}
      {message ? <p className="text-sm text-gold">{message}</p> : null}
    </div>
  );
}

function VoteList({
  votes,
  players,
}: {
  votes: { playerId: string; decision: string; comment: string | null }[];
  players: MovePlayer[];
}) {
  if (votes.length === 0) return <p className="mt-2 text-sm text-muted">No votes yet.</p>;
  return (
    <ul className="mt-2 space-y-1 text-sm">
      {votes.map((vote) => (
        <li key={vote.playerId}>
          <span className="text-cream">{players.find((player) => player.id === vote.playerId)?.name ?? "Player"}</span>
          <span className="text-muted"> · {vote.decision}</span>
          {vote.comment ? <span className="text-muted"> · {vote.comment}</span> : null}
        </li>
      ))}
    </ul>
  );
}

function VoteButtons({
  busy,
  onVote,
}: {
  busy: boolean;
  onVote: (decision: "approve" | "decline") => void;
}) {
  return (
    <div className="mt-3 flex gap-2">
      <button
        type="button"
        disabled={busy}
        className="rounded-full bg-gold px-3 py-2 text-sm font-semibold text-ink disabled:opacity-50"
        onClick={() => onVote("approve")}
      >
        Approve
      </button>
      <button
        type="button"
        disabled={busy}
        className="rounded-full border border-line px-3 py-2 text-sm text-cream disabled:opacity-50"
        onClick={() => onVote("decline")}
      >
        Decline
      </button>
    </div>
  );
}
