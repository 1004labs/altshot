import type { Match, Team } from "@/lib/data/types";
import { decideMove, playersWhoOwe, sideTally, type MoveVote } from "./resolve";

export type MovePlayer = { id: string; name: string };

export type MoveVoteView = {
  playerId: string;
  decision: "approve" | "decline";
  comment: string | null;
};

export type MoveTargetView = {
  id: string;
  slotId: string;
  opponentMatchId: string | null;
  isEmpty: boolean;
  status: "pending" | "declined" | "accepted" | "expired";
  sortOrder: number;
  voterIds: string[];
  votes: MoveVoteView[];
};

export type MoveRequestView = {
  id: string;
  matchId: string;
  fromSlotId: string;
  requesterPlayerId: string;
  note: string | null;
  status: string;
  createdAt: string;
  label: string;
  ownVoterIds: string[];
  ownVotes: MoveVoteView[];
  targets: MoveTargetView[];
};

export type MoveEventView = {
  id: string;
  requestId: string;
  kind: string;
  detail: string | null;
  createdAt: string;
};

type RawRequest = {
  id: string;
  match_id: string;
  from_slot_id: string;
  requester_player_id: string;
  note: string | null;
  status: string;
  created_at: string;
};

type RawTarget = {
  id: string;
  request_id: string;
  slot_id: string;
  opponent_match_id: string | null;
  is_empty: boolean;
  status: string;
  sort_order: number;
};

type RawVote = {
  request_id: string;
  target_id: string | null;
  player_id: string;
  decision: string;
  comment: string | null;
};

export function rosterIds(match: Match | undefined, teams: Team[]): string[] {
  if (!match || match.isOpen) return [];
  const ids = [match.teamAId, match.teamBId];
  const players: string[] = [];
  for (const id of ids) {
    const team = teams.find((item) => item.id === id);
    if (!team) continue;
    for (const player of team.players) players.push(player.id);
  }
  return [...new Set(players)];
}

function teamName(id: string | null, teams: Team[]): string {
  if (!id) return "Open";
  return teams.find((team) => team.id === id)?.name ?? "Open";
}

export function matchLabel(match: Match | undefined, teams: Team[]): string {
  if (!match || match.isOpen) return "Open";
  return `${teamName(match.teamAId, teams)} vs ${teamName(match.teamBId, teams)}`;
}

function asDecision(value: string): "approve" | "decline" {
  return value === "decline" ? "decline" : "approve";
}

export function assembleRequests(
  requests: RawRequest[],
  targets: RawTarget[],
  votes: RawVote[],
  teams: Team[],
  matches: Match[],
): MoveRequestView[] {
  const matchById = new Map(matches.map((match) => [match.id, match]));
  return requests
    .map((request) => {
      const ownVotes = votes
        .filter((vote) => vote.request_id === request.id && vote.target_id == null)
        .map((vote) => ({
          playerId: vote.player_id,
          decision: asDecision(vote.decision),
          comment: vote.comment,
        }));
      const viewTargets: MoveTargetView[] = targets
        .filter((target) => target.request_id === request.id)
        .map((target) => ({
          id: target.id,
          slotId: target.slot_id,
          opponentMatchId: target.opponent_match_id,
          isEmpty: target.is_empty,
          status: target.status as MoveTargetView["status"],
          sortOrder: target.sort_order,
          voterIds: target.is_empty ? [] : rosterIds(matchById.get(target.opponent_match_id ?? ""), teams),
          votes: votes
            .filter((vote) => vote.request_id === request.id && vote.target_id === target.id)
            .map((vote) => ({
              playerId: vote.player_id,
              decision: asDecision(vote.decision),
              comment: vote.comment,
            })),
        }))
        .sort((a, b) => a.sortOrder - b.sortOrder);
      return {
        id: request.id,
        matchId: request.match_id,
        fromSlotId: request.from_slot_id,
        requesterPlayerId: request.requester_player_id,
        note: request.note,
        status: request.status,
        createdAt: request.created_at,
        label: matchLabel(matchById.get(request.match_id), teams),
        ownVoterIds: rosterIds(matchById.get(request.match_id), teams),
        ownVotes,
        targets: viewTargets,
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function requestVotes(request: MoveRequestView): MoveVote[] {
  return [
    ...request.ownVotes.map((vote) => ({ ...vote, targetId: null })),
    ...request.targets.flatMap((target) =>
      target.votes.map((vote) => ({ ...vote, targetId: target.id })),
    ),
  ];
}

export function progressPair(request: MoveRequestView, target: MoveTargetView): string {
  const own = sideTally(request.ownVoterIds, requestVotes(request).filter((vote) => vote.targetId == null), [
    request.requesterPlayerId,
  ]);
  if (target.isEmpty) return `${own.approved}/${own.required}`;
  const other = sideTally(target.voterIds, target.votes);
  return `${own.approved}/${own.required} and ${other.approved}/${other.required}`;
}

export function owesOn(request: MoveRequestView): string[] {
  if (request.status !== "pending") return [];
  return playersWhoOwe({
    requesterId: request.requesterPlayerId,
    ownVoterIds: request.ownVoterIds,
    targets: request.targets,
    votes: requestVotes(request),
  });
}

export function liveDecision(request: MoveRequestView) {
  return decideMove({
    requesterId: request.requesterPlayerId,
    ownVoterIds: request.ownVoterIds,
    targets: request.targets,
    votes: requestVotes(request),
  });
}
