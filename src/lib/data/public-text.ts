/**
 * The public board shows the golf shop as initials.
 * "Rainey" is the commissioner contact; the site says RC.
 */
export function publicText(value: string): string {
  return value.replace(/\bRainey\b/gi, "RC");
}

export function publicTextOrNull(value: string | null): string | null {
  if (value == null) return null;
  return publicText(value);
}
