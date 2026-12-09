/** Short margin from a match's result text: "4 & 3", "2 up", "halved", "awaiting". */
export function marginOf(result: string | null | undefined): string | null {
  if (!result) return null;
  if (/halved/i.test(result)) return "halved";
  if (/awaiting/i.test(result)) return "awaiting";
  const found = result.match(/\bwins\s+(.+)$/i);
  if (found) return found[1].trim();
  return result;
}
