import Link from "next/link";

const LINKS = [
  { href: "/", label: "This Week" },
  { href: "/standings", label: "Standings" },
  { href: "/results", label: "Results" },
  { href: "/skins", label: "Skins" },
  { href: "/teams", label: "Teams" },
  { href: "/schedule", label: "Schedule" },
] as const;

export function NavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="League" className="nav-scroll -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
      {LINKS.map((link) => {
        const active =
          pathname != null &&
          (link.href === "/"
            ? pathname === "/"
            : pathname === link.href || pathname.startsWith(`${link.href}/`));
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={
              active
                ? "shrink-0 rounded-full bg-gold px-3 py-1.5 text-sm font-semibold text-ink"
                : "shrink-0 rounded-full border border-line px-3 py-1.5 text-sm text-cream"
            }
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
