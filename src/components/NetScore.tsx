import { formatNet } from "@/lib/data/format";
import { scoreMark, scoreMarkLabel } from "@/lib/data/score-mark";

const MARK = {
  eagle:
    "inline-flex min-h-7 min-w-7 items-center justify-center rounded-full border border-cream px-1 ring-1 ring-cream ring-offset-1 ring-offset-raised",
  birdie:
    "inline-flex min-h-7 min-w-7 items-center justify-center rounded-full border border-cream px-1",
  bogey: "inline-flex min-h-7 min-w-7 items-center justify-center border border-cream px-1",
  double:
    "inline-flex min-h-7 min-w-7 items-center justify-center border border-cream px-1 ring-1 ring-cream ring-offset-1 ring-offset-raised",
  par: "",
  plain: "",
} as const;

export function NetScore({ net, par }: { net: number | null; par: number | null }) {
  if (net == null) return <span className="text-muted">—</span>;
  const label = formatNet(net);
  const mark = scoreMark(net, par);
  const className = MARK[mark];
  if (!className) {
    return (
      <span className="tabular-nums" aria-label={scoreMarkLabel(mark, label)}>
        {label}
      </span>
    );
  }
  return (
    <span className={`tabular-nums ${className}`} aria-label={scoreMarkLabel(mark, label)}>
      {label}
    </span>
  );
}
