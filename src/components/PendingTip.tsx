"use client";

import { useEffect, useId, useState } from "react";

export function PendingTip({ count }: { count: number }) {
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const tipId = useId();
  const open = hover || pinned;
  const text =
    count === 1
      ? "1 skin on St Andrews is pending until the end of the season. Nobody wins a skin against St Andrews until then."
      : `${count} skins on St Andrews are pending until the end of the season. Nobody wins a skin against St Andrews until then.`;

  useEffect(() => {
    if (!pinned) return;
    function close(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      const root = document.getElementById(tipId)?.parentElement;
      if (root?.contains(target)) return;
      setPinned(false);
    }
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [pinned, tipId]);

  return (
    <span className="relative inline-flex">
      <button
        type="button"
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-base leading-none text-gold"
        aria-expanded={open}
        aria-describedby={open ? tipId : undefined}
        aria-label="What the pending skin means"
        onPointerEnter={(event) => {
          if (event.pointerType !== "touch") setHover(true);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType !== "touch") setHover(false);
        }}
        onClick={() => setPinned((value) => !value)}
      >
        <span aria-hidden="true">ⓘ</span>
      </button>
      {open ? (
        <span
          id={tipId}
          role="tooltip"
          className="absolute right-0 top-full z-20 mt-1 w-56 rounded-lg border border-line bg-ink px-3 py-2 text-left text-xs font-normal normal-case leading-5 tracking-normal text-cream shadow-lg"
        >
          {text}
        </span>
      ) : null}
    </span>
  );
}
