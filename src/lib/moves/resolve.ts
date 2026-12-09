/**
 * Pure resolution rules for a move request. The SQL function in
 * 0004_swap_approvals.sql follows these same rules. Tests cover this module.
 *
 * A normal alternate-shot match has four rostered players. A ghost side
 * (PAR) has none, so that match asks only the players who are actually on it.
 * An empty bay asks nobody on the other side.
 */

export type MoveDecision = "approve" | "decline";

export type MoveVote = {
  playerId: string;
  /** Null means the requester's own match. */
  targetId: string | null;
  decision: MoveDecision;
};

export type MoveTargetState = {
  id: string;
  sortOrder: number;
  isEmpty: boolean;
  opponentMatchId: string | null;
  status: "pending" | "declined" | "accepted" | "expired";
  voterIds: string[];
};

export type MoveResolutionInput = {
  requesterId: string;
  ownVoterIds: string[];
  targets: MoveTargetState[];
  votes: MoveVote[];
};

export type SideTally = {
  approved: number;
  required: number;
  declined: boolean;
  complete: boolean;
  waitingIds: string[];
};

export type MoveResolution =
  | { kind: "declined" }
  | { kind: "swap"; targetId: string; opponentMatchId: string | null }
  | { kind: "pending"; declinedTargetIds: string[] };

export function sideTally(
  voterIds: string[],
  votes: { playerId: string; decision: MoveDecision; targetId?: string | null }[],
  autoApproveIds: string[] = [],
): SideTally {
  const byPlayer = new Map(votes.map((vote) => [vote.playerId, vote.decision]));
  const auto = new Set(autoApproveIds);
  if (voterIds.length === 0) {
    return { approved: 0, required: 0, declined: false, complete: false, waitingIds: [] };
  }
  const declined = voterIds.some((id) => byPlayer.get(id) === "decline");
  const approvedIds = voterIds.filter((id) => {
    const decision = byPlayer.get(id);
    if (decision === "decline") return false;
    return decision === "approve" || auto.has(id);
  });
  const waitingIds = voterIds.filter((id) => !approvedIds.includes(id) && byPlayer.get(id) !== "decline");
  return {
    approved: approvedIds.length,
    required: voterIds.length,
    declined,
    complete: !declined && approvedIds.length === voterIds.length,
    waitingIds,
  };
}

export function decideMove(input: MoveResolutionInput): MoveResolution {
  const ownVotes = input.votes.filter((vote) => vote.targetId == null);
  const own = sideTally(input.ownVoterIds, ownVotes, [input.requesterId]);
  if (own.declined) return { kind: "declined" };

  const declinedTargetIds: string[] = [];
  for (const target of input.targets) {
    if (target.status !== "pending" || target.isEmpty) continue;
    const tally = sideTally(
      target.voterIds,
      input.votes.filter((vote) => vote.targetId === target.id),
    );
    if (tally.declined) declinedTargetIds.push(target.id);
  }

  if (!own.complete) return { kind: "pending", declinedTargetIds };

  const open = input.targets
    .filter((target) => target.status === "pending" && !declinedTargetIds.includes(target.id))
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));

  for (const target of open) {
    if (target.isEmpty) {
      return { kind: "swap", targetId: target.id, opponentMatchId: target.opponentMatchId };
    }
    const tally = sideTally(
      target.voterIds,
      input.votes.filter((vote) => vote.targetId === target.id),
    );
    if (tally.complete) {
      return { kind: "swap", targetId: target.id, opponentMatchId: target.opponentMatchId };
    }
  }

  return { kind: "pending", declinedTargetIds };
}

/** Player ids who still owe a vote on a live part of the request. */
export function playersWhoOwe(input: MoveResolutionInput): string[] {
  const decision = decideMove(input);
  if (decision.kind !== "pending") return [];
  const knocked = new Set(decision.declinedTargetIds);
  const own = sideTally(
    input.ownVoterIds,
    input.votes.filter((vote) => vote.targetId == null),
    [input.requesterId],
  );
  const ids = new Set(own.waitingIds);
  for (const target of input.targets) {
    if (target.status !== "pending" || target.isEmpty || knocked.has(target.id)) continue;
    const tally = sideTally(
      target.voterIds,
      input.votes.filter((vote) => vote.targetId === target.id),
    );
    if (tally.declined || tally.complete) continue;
    for (const id of tally.waitingIds) ids.add(id);
  }
  return [...ids];
}
