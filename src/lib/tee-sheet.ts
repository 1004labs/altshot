import type { PresentedMatch } from "./present";
import type { Slot } from "./data/types";

export type BayCard = {
  slotId: string;
  time: string;
  /** "Bay 1" when the database left slots.bay empty. */
  bayLabel: string;
  match: PresentedMatch | null;
};

export type TeeGroup = {
  time: string;
  bays: BayCard[];
};

/**
 * Two slots at the same tee time are the two bays. The database does not name
 * them (bay is null), so Bay 1 is the earlier match on the card, then slot id.
 */
export function buildTeeSheet(slots: Slot[], matches: PresentedMatch[], weekId: string): TeeGroup[] {
  const weekSlots = slots.filter((slot) => slot.weekId === weekId);
  const matchBySlot = new Map<string, PresentedMatch>();
  for (const match of matches) {
    if (match.slotId) matchBySlot.set(match.slotId, match);
  }

  const byTime = new Map<string, Slot[]>();
  for (const slot of weekSlots) {
    const list = byTime.get(slot.time) ?? [];
    list.push(slot);
    byTime.set(slot.time, list);
  }

  return [...byTime.keys()].sort().map((time) => {
    const group = (byTime.get(time) ?? []).slice().sort((a, b) => {
      const orderA = matchBySlot.get(a.id)?.sortOrder ?? 9999;
      const orderB = matchBySlot.get(b.id)?.sortOrder ?? 9999;
      return orderA - orderB || a.id.localeCompare(b.id);
    });
    return {
      time,
      bays: group.map((slot, index) => ({
        slotId: slot.id,
        time,
        bayLabel: slot.bay?.trim() || `Bay ${index + 1}`,
        match: matchBySlot.get(slot.id) ?? null,
      })),
    };
  });
}

export function slotLabel(sheet: TeeGroup[], slotId: string): string | null {
  for (const group of sheet) {
    const bay = group.bays.find((item) => item.slotId === slotId);
    if (bay) return `${bay.time}|${bay.bayLabel}`;
  }
  return null;
}
