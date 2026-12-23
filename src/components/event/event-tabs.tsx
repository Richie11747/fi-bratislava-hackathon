"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const EVENT_TABS = [
  ["", "Prehľad"],
  ["/teams", "Tímy"],
  ["/leaderboard", "Leaderboard"],
  ["/projects", "Projekty"],
  ["/program", "Program"],
] as const;

/** Tabs of the event hub; the active one has the lime underline. */
export function EventTabs({ base }: { base: string }) {
  const path = usePathname();
  return (
    <nav
      aria-label="Event"
      className="-mb-px flex w-full gap-7 overflow-x-auto text-[15px] font-semibold lg:ml-6 lg:w-auto"
    >
      {EVENT_TABS.map(([sub, label]) => {
        const href = `${base}${sub}`;
        const active = sub === "" ? path === href : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "border-b pt-3 pb-3 whitespace-nowrap transition-colors lg:pt-[24px] lg:pb-[21px]",
              active ? "border-spark text-foreground" : "border-transparent text-panel-muted hover:text-foreground",
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
