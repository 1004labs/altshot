import Link from "next/link";
import { teamPath } from "@/lib/data/slug";

export function TeamLink({
  name,
  id,
  ghost,
  className,
}: {
  name: string;
  id: string | null;
  ghost?: boolean;
  className?: string;
}) {
  const body = <span className={ghost ? "italic" : undefined}>{name}</span>;
  if (!id) return <span className={className}>{body}</span>;
  return (
    <Link
      href={teamPath(name)}
      className={`break-words underline decoration-line/60 underline-offset-2 hover:text-gold ${className ?? ""}`}
    >
      {body}
    </Link>
  );
}
