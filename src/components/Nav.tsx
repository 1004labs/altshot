"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { NavLinks } from "./NavLinks";

export function Nav() {
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const current = ref.current?.querySelector<HTMLElement>("[aria-current='page']");
    const nav = current?.parentElement;
    if (!current || !nav) return;
    const navBox = nav.getBoundingClientRect();
    const box = current.getBoundingClientRect();
    const hidden = box.left < navBox.left - 1 || box.right > navBox.right + 1;
    if (hidden) current.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [pathname]);

  return (
    <div ref={ref}>
      <NavLinks pathname={pathname} />
    </div>
  );
}
