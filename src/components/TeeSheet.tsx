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
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { requestTimeChange } from "@/app/actions/request-move";
import { formatTeeTime } from "@/lib/data/format";
import type { PendingMove } from "@/lib/data/types";
import type { PresentedMatch } from "@/lib/present";
import type { BayCard, TeeGroup } from "@/lib/tee-sheet";
import { GhostChip } from "./GhostChip";
import { TeamLink } from "./TeamLink";

type Draft = {
  match: PresentedMatch;
  from: BayCard;
  to: BayCard;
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
    <p
      className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-gold"
      aria-label={match.flightName ?? match.flightTag ?? undefined}
    >
      <span aria-hidden="true">{match.flightTag}</span>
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
  moves,
  sheet,
  onSelect,
}: {
  match: PresentedMatch;
  selected: boolean;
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
      className={`rounded-xl border px-3 py-3 ${
        match.isParMatch ? "border-gold/70 bg-olive-deep" : "border-line bg-raised"
      } ${selected ? "ring-2 ring-gold" : ""} ${isDragging ? "opacity-40" : ""}`}
      onClick={() => onSelect(match)}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <button
          type="button"
          className="rounded-full border border-line px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted"
          aria-label={`Drag ${matchLabel(match)} to another bay`}
          ref={setNodeRef}
          {...listeners}
          {...attributes}
          onClick={(event) => event.stopPropagation()}
        >
          Drag
        </button>
        {selected ? <span className="text-[11px] text-gold">Tap a bay</span> : null}
      </div>
      <CardBody match={match} />
      <MoveChips matchId={match.id} moves={moves} sheet={sheet} />
    </div>
  );
}

function Bay({
  bay,
  selectedId,
  moves,
  sheet,
  onSelect,
  onChoose,
}: {
  bay: BayCard;
  selectedId: string | null;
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

function MoveSheet({
  draft,
  onClose,
}: {
  draft: Draft | null;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const nameId = useId();
  const noteId = useId();
  const [name, setName] = useState("");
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

  const occupant = draft?.to.match && draft.to.match.id !== draft.match.id ? draft.to.match : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft || sending) return;
    setSending(true);
    setError(null);
    const result = await requestTimeChange({
      matchId: draft.match.id,
      fromSlotId: draft.from.slotId,
      toSlotId: draft.to.slotId,
      requesterName: name,
      note,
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
              The shop has the note. {matchLabel(draft.match)} stays in {placeLabel(draft.from)} until
              somebody says yes.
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
              {matchLabel(draft.match)} from {placeLabel(draft.from)} to {placeLabel(draft.to)}.
            </p>
            {occupant ? (
              <p className="mt-1 text-sm leading-6 text-gold">
                (swap with {matchLabel(occupant)})
              </p>
            ) : null}
            <label className="mt-4 block text-sm" htmlFor={nameId}>
              Who’s asking?
              <input
                id={nameId}
                name="requester"
                required
                maxLength={60}
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="mt-1 w-full rounded-lg border border-line bg-olive-deep px-3 py-2 text-cream"
              />
            </label>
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
                disabled={sending || name.trim().length === 0}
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
}: {
  sheet: TeeGroup[];
  loose: PresentedMatch[];
  moves: PendingMove[];
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const ignoreClick = useRef(false);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor),
  );
  const bays = sheet.flatMap((group) => group.bays);
  const matches = bays.map((bay) => bay.match).filter((match): match is PresentedMatch => Boolean(match));
  const dragging = matches.find((match) => match.id === draggingId) ?? null;
  const selected = matches.find((match) => match.id === selectedId) ?? null;

  function bayOf(matchId: string): BayCard | undefined {
    return bays.find((bay) => bay.match?.id === matchId);
  }

  function openDraft(match: PresentedMatch, to: BayCard) {
    const from = bayOf(match.id);
    if (!from || from.slotId === to.slotId) return;
    setSelectedId(null);
    setDraft({ match, from, to });
  }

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
    openDraft(match, to);
  }

  function onDragStart(event: DragStartEvent) {
    setDraggingId(String(event.active.id));
  }

  return (
    <div>
      <p className="mb-4 text-sm leading-6 text-muted">
        Two screens a tee time. The card doesn’t name them, so they’re Bay 1 and Bay 2. Drag a
        match into another bay, or tap the card and then tap the bay. Nothing moves until the shop
        says yes.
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
                      moves={moves}
                      sheet={sheet}
                      onSelect={(match) => {
                        if (ignoreClick.current) return;
                        setSelectedId((current) => (current === match.id ? null : match.id));
                      }}
                      onChoose={(target) => {
                        const match = matches.find((item) => item.id === selectedId);
                        if (match) openDraft(match, target);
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
            <div className="rounded-xl border border-gold bg-raised px-3 py-3 shadow-lg">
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
              <li key={match.id} className="rounded-xl border border-line bg-raised px-3 py-3">
                <CardBody match={match} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <MoveSheet
        key={draft ? `${draft.match.id}:${draft.to.slotId}` : "closed"}
        draft={draft}
        onClose={() => setDraft(null)}
      />
    </div>
  );
}
