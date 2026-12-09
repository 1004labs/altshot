import type { ReactNode } from "react";

export function PageHeader({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <header className="mb-5">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
        {eyebrow}
      </p>
      <h1 className="mt-1 break-words font-display text-[2.55rem] leading-[0.95] text-cream">
        {title}
      </h1>
      {children ? (
        <div className="mt-3 space-y-2 text-sm leading-6 text-muted">{children}</div>
      ) : null}
    </header>
  );
}
