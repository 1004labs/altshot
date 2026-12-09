import Link from "next/link";
import { PendingTip } from "./PendingTip";

export function SkinCount({
  won,
  pending,
  href,
  quiet,
}: {
  won: number;
  pending: number;
  href: string;
  quiet?: boolean;
}) {
  const text = pending > 0 ? `${won} + ${pending}` : String(won);
  const title =
    pending > 0
      ? `${won} won, plus ${pending} pending on St Andrews until the end of the season`
      : undefined;
  const muted = quiet && won === 0 && pending === 0;
  return (
    <span className="inline-flex items-center">
      <Link
        href={href}
        title={title}
        className={`tabular-nums underline decoration-line/60 underline-offset-2 hover:text-gold ${
          muted ? "text-muted" : "font-semibold text-gold"
        }`}
      >
        {text}
      </Link>
      {pending > 0 ? <PendingTip count={pending} /> : null}
    </span>
  );
}
