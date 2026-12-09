"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { NavLinks } from "./NavLinks";

export function Nav() {
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const current = ref.current?.querySelector<HTMLElement>("[aria-current='page']");
    current?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [pathname]);

  return (
    <div ref={ref}>
      <NavLinks pathname={pathname} />
    </div>
  );
}
