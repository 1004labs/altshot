"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { createSwapRequest } from "@/app/actions/swap-requests";
import { formatTeeTime } from "@/lib/data/format";
import type { PendingMove } from "@/lib/data/types";
import type { MovePlayer, MoveRequestView } from "@/lib/moves/board";
import { progressPair } from "@/lib/moves/board";
import { flightSurface, type PresentedMatch } from "@/lib/present";
import type { BayCard, TeeGroup } from "@/lib/tee-sheet";
import { GhostChip } from "./GhostChip";
import { PlayerPicker, usePlayerId } from "./PlayerPicker";
import { TeamLink } from "./TeamLink";

type Roster = { teamId: string; players: MovePlayer[] };

type Draft = {
  match: PresentedMatch;
  from: BayCard;
  targets: BayCard[];
};

function matchLabel(match: PresentedMatch): string {
  if (match.isOpen) return "Open";
  return `${match.sideA?.name ?? "Open"} vs ${match.sideB?.name ?? "Open"}`;
}

function placeLabel(bay: BayCard): string {
  const tee = formatTeeTime(bay.time);
  return `${tee.clock} ${tee.meridiem} · ${bay.bayLabel}`;
}

function destination(sheet: TeeGroup[], slotId: string): string {
  for (const group of sheet) {
    const bay = group.bays.find((item) => item.slotId === slotId);
    if (bay) return placeLabel(bay);
  }
  return "another bay";
}

function FlightTag({ match }: { match: PresentedMatch }) {
  if (!match.flightTag) return null;
  return (
    <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-gold">
      {match.flightTag}
    </p>
  );
}

function MoveChips({
  matchId,
  moves,
  sheet,
}: {
  matchId: string;
  moves: PendingMove[];
  sheet: TeeGroup[];
}) {
  const mine = moves.filter((move) => move.matchId === matchId && move.toSlotId);
  if (mine.length === 0) return null;
  return (
    <ul className="mt-2 space-y-1">
      {mine.map((move) => (
        <li key={move.id} className="text-xs font-medium text-gold">
          Move requested → {destination(sheet, move.toSlotId ?? "")}
        </li>
      ))}
    </ul>
  );
}

function CardBody({ match }: { match: PresentedMatch }) {
  const showMargin = match.status === "completed" || match.status === "unfinished";
  const margin = showMargin ? (match.margin ?? "—") : "vs";
  const quiet = match.status === "unfinished";
  return (
    <>
      <FlightTag match={match} />
      {match.isParMatch ? (
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-gold">PAR match</p>
      ) : null}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        <span
          className="min-w-0 break-words leading-5"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          {match.sideA ? (
            <TeamLink name={match.sideA.name} id={match.sideA.id} ghost={match.sideA.isGhost} />
          ) : (
            "Open"
          )}
          {match.sideA?.isGhost ? <GhostChip /> : null}
        </span>
        <span className="text-center text-sm font-semibold tabular-nums text-gold">{margin}</span>
        <span
          className="min-w-0 break-words text-right leading-5"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          {match.sideB ? (
            <TeamLink name={match.sideB.name} id={match.sideB.id} ghost={match.sideB.isGhost} />
          ) : (
            "Open"
          )}
          {match.sideB?.isGhost ? <GhostChip /> : null}
        </span>
      </div>
      {quiet ? <p className="mt-2 text-sm text-muted">Unfinished</p> : null}
    </>
  );
}

function DraggableCard({
  match,
  selected,
  requested,
  moves,
  sheet,
  onSelect,
}: {
  match: PresentedMatch;
  selected: boolean;
  requested: boolean;
  moves: PendingMove[];
  sheet: TeeGroup[];
  onSelect: (match: PresentedMatch) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: match.id,
    data: { matchId: match.id },
  });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      role="group"
      aria-roledescription="draggable match"
      aria-label={`Drag ${matchLabel(match)} to another bay`}
      className={`cursor-grab touch-pan-y rounded-xl border px-3 py-3 active:cursor-grabbing ${
        requested ? "border-amber-400 bg-amber-400/10" : flightSurface(match.flightTag, match.isParMatch)
      } ${selected ? "ring-2 ring-gold" : ""} ${isDragging ? "opacity-40" : ""}`}
      onClick={() => onSelect(match)}
    >
      {requested ? <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-200">Move requested</p> : null}
      {selected ? <p className="mb-2 text-[11px] text-gold">Tap a bay</p> : null}
      <CardBody match={match} />
      <MoveChips matchId={match.id} moves={moves} sheet={sheet} />
    </div>
  );
}

function Bay({
  bay,
  selectedId,
  requestedMatchIds,
  ghosts,
  moves,
  sheet,
  onSelect,
  onChoose,
}: {
  bay: BayCard;
  selectedId: string | null;
  requestedMatchIds: Set<string>;
  ghosts: { key: string; title: string; detail: string; href?: string }[];
  moves: PendingMove[];
  sheet: TeeGroup[];
  onSelect: (match: PresentedMatch) => void;
  onChoose: (bay: BayCard) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: bay.slotId });
  const match = bay.match;
  const armed = selectedId != null && match?.id !== selectedId;
  const swap = Boolean(match && !match.isOpen);
  return (
    <div
      ref={setNodeRef}
      className={`rounded-xl p-1 ${isOver ? "bg-gold/15 ring-2 ring-gold" : ""}`}
    >
      <p className="mb-1 px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
        {bay.bayLabel}
        {isOver ? <span className="text-gold">{swap ? " · swap" : " · open"}</span> : null}
      </p>
      {match && !match.isOpen ? (
        <DraggableCard
          match={match}
          selected={selectedId === match.id}
          requested={requestedMatchIds.has(match.id)}
          moves={moves}
          sheet={sheet}
          onSelect={onSelect}
        />
      ) : (
        <div className="rounded-xl border border-dashed border-gold/60 px-3 py-3">
          <p className="font-display text-2xl text-gold">Open</p>
          <p className="mt-1 text-sm text-muted">Empty bay. Drop a match here to ask for it.</p>
          {match ? <MoveChips matchId={match.id} moves={moves} sheet={sheet} /> : null}
        </div>
      )}
      {ghosts.map((ghost) => (
        <div key={ghost.key} className="mt-2 rounded-xl border border-dashed border-amber-400 bg-amber-400/10 px-3 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-200">Requested</p>
          <p className="mt-1 text-sm text-cream">{ghost.title}</p>
          <p className="mt-1 text-xs text-amber-100">{ghost.detail}</p>
          {ghost.href ? (
            <Link href={ghost.href} className="mt-2 inline-block text-xs font-semibold text-gold">
              Open the request
            </Link>
          ) : null}
        </div>
      ))}
      {armed ? (
        <button
          type="button"
          className="mt-2 w-full rounded-full border border-gold/70 px-3 py-2 text-sm font-semibold text-gold"
          onClick={() => onChoose(bay)}
        >
          {swap ? `Swap into ${bay.bayLabel}` : `Move to ${bay.bayLabel}`}
        </button>
      ) : null}
    </div>
  );
}

function playersFor(match: PresentedMatch, rosters: Roster[]): { id: string; name: string }[] {
  const ids = [match.sideA?.id, match.sideB?.id].filter((id): id is string => Boolean(id));
  const players = ids.flatMap((id) => rosters.find((roster) => roster.teamId === id)?.players ?? []);
  return [...new Map(players.map((player) => [player.id, player])).values()];
}

function MoveSheet({
  draft,
  rosters,
  onClose,
}: {
  draft: Draft | null;
  rosters: Roster[];
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const noteId = useId();
  const [playerId, choosePlayer] = usePlayerId();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (draft && !dialog.open) dialog.showModal();
    if (!draft && dialog.open) dialog.close();
  }, [draft]);

  const matchPlayers = draft ? playersFor(draft.match, rosters) : [];

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft || sending || !playerId) return;
    setSending(true);
    setError(null);
    const result = await createSwapRequest({
      matchId: draft.match.id,
      playerId,
      note,
      slotIds: draft.targets.map((target) => target.slotId),
    });
    setSending(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setSent(true);
  }

  return (
    <dialog
      ref={dialogRef}
      className="move-sheet"
      aria-labelledby="move-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={onClose}
    >
      <div className="rounded-t-2xl border border-line bg-olive px-4 py-4 text-cream shadow-lg sm:rounded-2xl">
        {draft && sent ? (
          <div>
            <h2 id="move-title" className="font-display text-3xl leading-none text-gold">
              Request’s in.
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted">
              {matchLabel(draft.match)} stays in {placeLabel(draft.from)} until every player who has
              to say yes has said it. Then the first bay that clears swaps, and the rest expire.
            </p>
            <button
              type="button"
              className="mt-4 w-full rounded-full bg-gold px-4 py-3 text-sm font-semibold text-ink"
              onClick={onClose}
            >
              Back to the card
            </button>
          </div>
        ) : draft ? (
          <form onSubmit={submit}>
            <h2 id="move-title" className="font-display text-3xl leading-none text-cream">
              Request move
            </h2>
            <p className="mt-3 text-sm leading-6">
              {matchLabel(draft.match)} from {placeLabel(draft.from)}, asking for{" "}
              {draft.targets.map((target) => placeLabel(target)).join(", ")}.
            </p>
            <ul className="mt-2 space-y-1 text-sm text-gold">
              {draft.targets.map((target) => {
                const other = target.match && target.match.id !== draft.match.id ? target.match : null;
                const swapping = Boolean(other && !other.isOpen);
                return (
                  <li key={target.slotId}>
                    {placeLabel(target)}
                    {swapping ? ` (swap with ${matchLabel(other!)})` : " (empty bay)"}
                  </li>
                );
              })}
            </ul>
            <div className="mt-4">
              <PlayerPicker players={matchPlayers} value={playerId} onChange={choosePlayer} />
            </div>
            <label className="mt-3 block text-sm" htmlFor={noteId}>
              Note, if you need one
              <textarea
                id={noteId}
                name="note"
                maxLength={240}
                rows={3}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                className="mt-1 w-full rounded-lg border border-line bg-olive-deep px-3 py-2 text-cream"
              />
            </label>
            {error ? (
              <p role="alert" className="mt-3 text-sm leading-6 text-gold">
                {error}
              </p>
            ) : null}
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="submit"
                disabled={sending || !playerId}
                className="rounded-full bg-gold px-4 py-3 text-sm font-semibold text-ink disabled:opacity-50"
              >
                {sending ? "Sending…" : "Send request"}
              </button>
              <button
                type="button"
                className="rounded-full border border-line px-4 py-3 text-sm text-cream"
                onClick={onClose}
              >
                Never mind
              </button>
            </div>
          </form>
        ) : null}
      </div>
    </dialog>
  );
}

export function TeeSheet({
  sheet,
  loose,
  moves,
  requests,
  rosters,
}: {
  sheet: TeeGroup[];
  loose: PresentedMatch[];
  moves: PendingMove[];
  requests: MoveRequestView[];
  rosters: Roster[];
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [picks, setPicks] = useState<{ matchId: string; slotIds: string[] } | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const ignoreClick = useRef(false);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor),
  );
  const bays = sheet.flatMap((group) => group.bays);
  const matches = bays.map((bay) => bay.match).filter((match): match is PresentedMatch => Boolean(match));
  const dragging = matches.find((match) => match.id === draggingId) ?? null;
  const selected = matches.find((match) => match.id === selectedId) ?? null;

  function bayOf(matchId: string): BayCard | undefined {
    return bays.find((bay) => bay.match?.id === matchId);
  }

  function addPick(match: PresentedMatch, to: BayCard) {
    const from = bayOf(match.id);
    if (!from || from.slotId === to.slotId || match.isOpen) return;
    setSelectedId(null);
    setPicks((current) => {
      if (!current || current.matchId !== match.id) return { matchId: match.id, slotIds: [to.slotId] };
      if (current.slotIds.includes(to.slotId)) return current;
      return { ...current, slotIds: [...current.slotIds, to.slotId] };
    });
  }

  const pickedMatch = picks ? matches.find((match) => match.id === picks.matchId) : undefined;
  const pickedBays = picks
    ? picks.slotIds
        .map((id) => bays.find((bay) => bay.slotId === id))
        .filter((bay): bay is BayCard => Boolean(bay))
    : [];
  const requestedMatchIds = new Set(
    requests.filter((request) => request.status === "pending").map((request) => request.matchId),
  );

  function onDragEnd(event: DragEndEvent) {
    ignoreClick.current = true;
    requestAnimationFrame(() => {
      ignoreClick.current = false;
    });
    setDraggingId(null);
    const matchId = String(event.active.id);
    const slotId = event.over ? String(event.over.id) : null;
    const match = matches.find((item) => item.id === matchId);
    const to = slotId ? bays.find((bay) => bay.slotId === slotId) : undefined;
    if (!match || !to) return;
    addPick(match, to);
  }

  function onDragStart(event: DragStartEvent) {
    setDraggingId(String(event.active.id));
  }

  return (
    <div>
      <p className="mb-4 text-sm leading-6 text-muted">
        Two screens a tee time. The card doesn’t name them, so they’re Bay 1 and Bay 2. Hold a
        match, then drag it to another bay, or tap the card and then tap the bay. A quick tap on a
        name still opens that team. Nothing moves until the shop says yes.
      </p>
      <p className="sr-only" aria-live="polite">
        {selected ? `${matchLabel(selected)} selected. Tap the bay you want.` : ""}
      </p>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragCancel={() => setDraggingId(null)}
      >
        <div className="space-y-6">
          {sheet.map((group) => {
            const tee = formatTeeTime(group.time);
            return (
              <section key={group.time}>
                <h2 className="mb-2 font-display text-3xl leading-none text-gold">
                  {tee.clock}{" "}
                  <span className="text-base tracking-[0.14em] text-muted">{tee.meridiem}</span>
                </h2>
                <div className="grid gap-2 sm:grid-cols-2">
                  {group.bays.map((bay) => (
                    <Bay
                      key={bay.slotId}
                      bay={bay}
                      selectedId={selectedId}
                      requestedMatchIds={requestedMatchIds}
                      ghosts={ghostsFor(bay, picks, requests, sheet)}
                      moves={moves}
                      sheet={sheet}
                      onSelect={(match) => {
                        if (ignoreClick.current) return;
                        setSelectedId((current) => (current === match.id ? null : match.id));
                      }}
                      onChoose={(target) => {
                        const match = matches.find((item) => item.id === selectedId);
                        if (match) addPick(match, target);
                      }}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
        <DragOverlay>
          {dragging ? (
            <div className={`rounded-xl border px-3 py-3 shadow-lg ${flightSurface(dragging.flightTag, dragging.isParMatch)}`}>
              <CardBody match={dragging} />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
      {loose.length > 0 ? (
        <section className="mt-6">
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted">
            No tee time
          </h2>
          <ul className="space-y-2">
            {loose.map((match) => (
              <li key={match.id} className={`rounded-xl border px-3 py-3 ${flightSurface(match.flightTag, match.isParMatch)}`}>
                <CardBody match={match} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {pickedMatch && pickedBays.length > 0 ? (
        <div className="sticky bottom-3 mt-4 rounded-xl border border-amber-400/70 bg-olive px-3 py-3 shadow-lg">
          <p className="text-sm text-cream">
            {matchLabel(pickedMatch)} · {pickedBays.length} {pickedBays.length === 1 ? "bay" : "bays"} picked
          </p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              className="rounded-full bg-gold px-4 py-2 text-sm font-semibold text-ink"
              onClick={() => {
                const from = bayOf(pickedMatch.id);
                if (!from) return;
                setDraft({ match: pickedMatch, from, targets: pickedBays });
              }}
            >
              Send request
            </button>
            <button
              type="button"
              className="rounded-full border border-line px-4 py-2 text-sm text-cream"
              onClick={() => setPicks(null)}
            >
              Clear
            </button>
          </div>
        </div>
      ) : null}
      <MoveSheet
        key={draft ? draft.targets.map((target) => target.slotId).join(",") : "closed"}
        draft={draft}
        rosters={rosters}
        onClose={() => {
          setDraft(null);
          setPicks(null);
        }}
      />
    </div>
  );
}

function ghostsFor(
  bay: BayCard,
  picks: { matchId: string; slotIds: string[] } | null,
  requests: MoveRequestView[],
  sheet: TeeGroup[],
): { key: string; title: string; detail: string; href?: string }[] {
  const ghosts: { key: string; title: string; detail: string; href?: string }[] = [];
  if (picks?.slotIds.includes(bay.slotId)) {
    const home = sheet.flatMap((group) => group.bays).find((item) => item.match?.id === picks.matchId);
    ghosts.push({
      key: `pick-${picks.matchId}`,
      title: home?.match ? matchLabel(home.match) : "Move",
      detail: "Not sent yet",
    });
  }
  for (const request of requests) {
    if (request.status !== "pending") continue;
    const target = request.targets.find((item) => item.slotId === bay.slotId && item.status === "pending");
    if (!target) continue;
    ghosts.push({
      key: target.id,
      title: request.label,
      detail: progressPair(request, target),
      href: `/requests/${request.id}`,
    });
  }
  return ghosts;
}
