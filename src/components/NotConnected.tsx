export function NotConnected() {
  return (
    <main id="content">
      <div className="rounded-2xl border border-dashed border-gold/70 bg-olive-deep px-5 py-8 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">No signal</p>
        <h1 className="mt-1 font-display text-4xl leading-none text-cream">
          League data not connected.
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-muted">
          The scorecards are still in the clubhouse. This site needs its database hooked up
          before it can show the board. Check back soon.
        </p>
      </div>
    </main>
  );
}
