/** URL slug for a team or course name. Stable and public: it is derived from the name. */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function teamPath(name: string): string {
  return `/teams/${slugify(name)}`;
}

export function coursePath(name: string): string {
  return `/courses/${slugify(name)}`;
}
