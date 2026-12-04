"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRealtime } from "./realtime-provider";
import { LiveBadge } from "./ui";

const LINKS = [
  { href: "/", label: "Overview", glyph: "◆" },
  { href: "/live", label: "Live traffic", glyph: "≋" },
  { href: "/threats", label: "Threats", glyph: "⚠" },
  { href: "/explorer", label: "Explorer", glyph: "⌕" },
  { href: "/analytics", label: "Analytics", glyph: "▤" },
  { href: "/model", label: "Model", glyph: "◎" },
  { href: "/status", label: "System status", glyph: "♥" },
] as const;

export function Nav() {
  const pathname = usePathname();
  const { status } = useRealtime();

  return (
    <aside className="border-b border-line bg-bg md:sticky md:top-0 md:h-screen md:w-56 md:shrink-0 md:border-b-0 md:border-r">
      <div className="flex items-center justify-between gap-3 px-4 py-4 md:block">
        <Link href="/" className="flex items-center gap-2 font-mono text-base font-semibold text-ink-strong">
          <span aria-hidden="true" className="text-accent">
            ▲
          </span>
          SENTINEL
        </Link>
        <p className="hidden text-[11px] text-muted md:mt-1 md:block">Web threat detection · MiniShop</p>
        <div className="md:mt-4">
          <LiveBadge status={status} />
        </div>
      </div>
      <nav aria-label="Main" className="overflow-x-auto px-2 pb-2 md:pb-0">
        <ul className="flex gap-1 md:flex-col">
          {LINKS.map((l) => {
            const active = l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
            return (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-2.5 whitespace-nowrap rounded-md px-3 py-2 text-sm transition-colors ${
                    active
                      ? "bg-panel-2 text-ink-strong shadow-[inset_2px_0_0_var(--color-accent)]"
                      : "text-muted hover:bg-panel hover:text-ink"
                  }`}
                >
                  <span aria-hidden="true" className={`w-4 text-center font-mono ${active ? "text-accent" : ""}`}>
                    {l.glyph}
                  </span>
                  {l.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <p className="hidden px-5 pt-6 text-[11px] leading-relaxed text-muted md:block">
        Public, read-only view. Predictions are signals for review, not proof of an attack.
      </p>
    </aside>
  );
}
