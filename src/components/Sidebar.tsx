"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BedDouble, CalendarDays, Map, Wallet } from "lucide-react";

const nav = [
  { href: "/", label: "Itinerary", icon: CalendarDays },
  { href: "/map", label: "Map", icon: Map },
  { href: "/stays", label: "Stays", icon: BedDouble },
  { href: "/budget", label: "Budget", icon: Wallet },
];

export function Sidebar({ toBook, account }: { toBook: number; account?: React.ReactNode }) {
  const path = usePathname();

  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-white md:flex">
      <div className="flex h-14 items-center gap-2.5 border-b border-line px-4">
        <div className="grid size-6 place-items-center rounded-md bg-pink text-[13px] font-semibold text-white">日</div>
        <span className="font-semibold">Japan 2027</span>
      </div>
      <nav className="flex flex-col gap-0.5 p-2">
        {nav.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex h-8 items-center gap-2.5 rounded-md px-2.5 font-medium transition-colors ${
                active ? "bg-pink-soft text-pink-strong" : "text-ink-2 hover:bg-hover"
              }`}
            >
              <Icon size={16} strokeWidth={1.8} />
              {label}
              {label === "Itinerary" && toBook > 0 && (
                <span className="ml-auto rounded-full bg-pink px-1.5 text-[11px] font-semibold leading-[18px] text-white">
                  {toBook}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto border-t border-line p-2">
        <div className="px-2.5 pt-1 pb-2 text-[12px] text-muted">Tokyo → Kyoto → Osaka → Tokyo</div>
        {account}
      </div>
    </aside>
  );
}

export function MobileNav() {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto border-b border-line bg-white px-3 py-2 md:hidden">
      {nav.map(({ href, label }) => {
        const active = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`rounded-md px-2.5 py-1 font-medium ${active ? "bg-pink-soft text-pink-strong" : "text-ink-2"}`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
