"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/upload", label: "Upload" },
  { href: "/settings", label: "Settings" },
];

export default function SiteNav() {
  const pathname = usePathname();
  return (
    <nav>
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} className={pathname === l.href ? "on" : ""}>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
