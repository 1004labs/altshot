"use client";

import { useSyncExternalStore } from "react";

/** TEMPORARY. The picked name stands in for magic-link auth. */
export const PLAYER_STORAGE_KEY = "altshot-player-id";
const PLAYER_EVENT = "altshot-player";

function subscribe(onChange: () => void) {
  window.addEventListener(PLAYER_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(PLAYER_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function readPlayer(): string | null {
  return window.localStorage.getItem(PLAYER_STORAGE_KEY);
}

export function usePlayerId(): [string | null, (id: string) => void] {
  const id = useSyncExternalStore(subscribe, readPlayer, () => null);
  function choose(next: string) {
    window.localStorage.setItem(PLAYER_STORAGE_KEY, next);
    window.dispatchEvent(new Event(PLAYER_EVENT));
  }
  return [id, choose];
}

export function PlayerPicker({
  players,
  value,
  onChange,
  label = "I’m …",
}: {
  players: { id: string; name: string }[];
  value: string | null;
  onChange: (id: string) => void;
  label?: string;
}) {
  return (
    <label className="block text-sm">
      {label}
      <span className="mt-1 block text-xs text-muted">Temporary. A login replaces this later.</span>
      <select
        className="mt-1 w-full rounded-lg border border-line bg-olive-deep px-3 py-2 text-cream"
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Pick your name</option>
        {players.map((player) => (
          <option key={player.id} value={player.id}>
            {player.name}
          </option>
        ))}
      </select>
    </label>
  );
}
