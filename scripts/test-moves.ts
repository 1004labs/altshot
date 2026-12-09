/** Resolution rules for swap approvals. Fixtures are made up. */
import assert from "node:assert/strict";
import { decideMove, playersWhoOwe, sideTally, type MoveResolutionInput } from "../src/lib/moves/resolve";

const own = ["a", "b", "c", "d"];
const opp = ["e", "f", "g", "h"];

function input(extra: Partial<MoveResolutionInput> = {}): MoveResolutionInput {
  return {
    requesterId: "a",
    ownVoterIds: own,
    targets: [
      {
        id: "t6",
        sortOrder: 0,
        isEmpty: false,
        opponentMatchId: "m6",
        status: "pending",
        voterIds: opp,
      },
      {
        id: "t5",
        sortOrder: 1,
        isEmpty: false,
        opponentMatchId: "m5",
        status: "pending",
        voterIds: ["i", "j", "k", "l"],
      },
    ],
    votes: [],
    ...extra,
  };
}

const tally = sideTally(own, [{ playerId: "b", targetId: null, decision: "approve" }], ["a"]);
assert.equal(tally.approved, 2);
assert.equal(tally.required, 4);
assert.equal(tally.complete, false);
assert.deepEqual(tally.waitingIds, ["c", "d"]);

assert.equal(decideMove(input()).kind, "pending", "requester alone is not enough");

const allOwn = own.map((playerId) => ({ playerId, targetId: null as string | null, decision: "approve" as const }));
const allOpp = opp.map((playerId) => ({ playerId, targetId: "t6", decision: "approve" as const }));
const won = decideMove(input({ votes: [...allOwn, ...allOpp] }));
assert.equal(won.kind, "swap");
if (won.kind === "swap") assert.equal(won.targetId, "t6");

const declinedOwn = decideMove(
  input({ votes: [{ playerId: "c", targetId: null, decision: "decline" }] }),
);
assert.equal(declinedOwn.kind, "declined");

const knocked = decideMove(
  input({
    votes: [
      ...allOwn,
      { playerId: "e", targetId: "t6", decision: "decline" },
      ...["i", "j", "k", "l"].map((playerId) => ({
        playerId,
        targetId: "t5",
        decision: "approve" as const,
      })),
    ],
  }),
);
assert.equal(knocked.kind, "swap");
if (knocked.kind === "swap") assert.equal(knocked.targetId, "t5", "a decline only knocks out that option");

const emptyFirst = decideMove(
  input({
    votes: allOwn,
    targets: [
      {
        id: "open",
        sortOrder: 0,
        isEmpty: true,
        opponentMatchId: "open-match",
        status: "pending",
        voterIds: [],
      },
      input().targets[0],
    ],
  }),
);
assert.equal(emptyFirst.kind, "swap");
if (emptyFirst.kind === "swap") {
  assert.equal(emptyFirst.targetId, "open");
  assert.equal(emptyFirst.opponentMatchId, "open-match");
}

const waiting = playersWhoOwe(input({ votes: [{ playerId: "b", targetId: null, decision: "approve" }] }));
assert.ok(waiting.includes("c") && waiting.includes("d"));
assert.ok(waiting.includes("e"), "the other bay can answer before Joy’s group finishes");

const waitingOpp = playersWhoOwe(input({ votes: [...allOwn, { playerId: "e", targetId: "t6", decision: "approve" }] }));
assert.ok(waitingOpp.includes("f"));
assert.ok(!waitingOpp.includes("a"));

console.log("test-moves: ok");
