/** How a net sits against par, in scorecard marks. */
export type ScoreMark = "eagle" | "birdie" | "par" | "bogey" | "double" | "plain";

/**
 * Circle for under par, double circle for 2 under or better,
 * square for over par, double square for 2 over or worse, nothing for par.
 * Half shots count as under or over without jumping to the double mark early.
 */
export function scoreMark(net: number, par: number | null): ScoreMark {
  if (par == null || Number.isNaN(net) || Number.isNaN(par)) return "plain";
  const diff = net - par;
  if (diff === 0) return "par";
  if (diff <= -2) return "eagle";
  if (diff < 0) return "birdie";
  if (diff >= 2) return "double";
  return "bogey";
}

export function scoreMarkLabel(mark: ScoreMark, netLabel: string): string {
  switch (mark) {
    case "eagle":
      return `${netLabel}, 2 under or better`;
    case "birdie":
      return `${netLabel}, under par`;
    case "bogey":
      return `${netLabel}, over par`;
    case "double":
      return `${netLabel}, 2 over or worse`;
    case "par":
      return `${netLabel}, par`;
    default:
      return netLabel;
  }
}
