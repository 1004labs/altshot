import Link from "next/link";

export default function NotFound() {
  return (
    <main id="content">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">Out of bounds</p>
      <h1 className="mt-1 font-display text-5xl leading-none text-cream">Lost ball.</h1>
      <p className="mt-3 max-w-sm text-sm leading-6 text-muted">
        That page isn’t on the card. The whiskey is still at the clubhouse.
      </p>
      <Link
        href="/"
        className="mt-5 inline-block rounded-full bg-gold px-4 py-2 text-sm font-semibold text-ink"
      >
        Back to this week
      </Link>
    </main>
  );
}
