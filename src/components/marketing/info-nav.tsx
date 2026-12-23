"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Arrow } from "@/components/features/hackathon-bits";
import { LEGAL_PAGES } from "@/lib/legal-pages";
import { cn } from "@/lib/utils";

/** Info pages in reading order: the tabs and the "next page" link follow this list. */
const INFO_PAGES = [
  { href: "/ako-to-funguje", label: "Ako to funguje" },
  { href: "/porota", label: "Porota a hodnotenie" },
  { href: "/faq", label: "Časté otázky" },
  { href: "/kontakt", label: "Kontakt" },
] as const;

/** Tabs between the info pages, so the topics read as one section split into short pages. */
export function InfoNav() {
  return <PageTabs label="O hackathone" pages={INFO_PAGES} />;
}

export function LegalNav() {
  return <PageTabs label="Právne dokumenty" pages={LEGAL_PAGES} />;
}

function PageTabs({ label, pages }: { label: string; pages: readonly { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav aria-label={label} className="border-b border-border print:hidden">
      <ul className="mx-auto flex w-full max-w-7xl gap-1 overflow-x-auto px-4 sm:px-6 lg:px-10">
        {pages.map((p) => {
          const active = path === p.href;
          return (
            <li key={p.href} className="shrink-0">
              <Link
                href={p.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px inline-block border-b px-3 py-4 text-[15px] font-semibold transition-colors",
                  active ? "border-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {p.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Closing link to the next info page (the last one points back to the hackathon). */
export function NextInfoPage() {
  const path = usePathname();
  const i = INFO_PAGES.findIndex((p) => p.href === path);
  const next = i >= 0 && i < INFO_PAGES.length - 1 ? INFO_PAGES[i + 1] : { href: "/#hackathon", label: "Hackathon" };
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-24 sm:px-6 lg:px-10">
      <Link
        href={next.href}
        className="group flex items-center justify-between gap-6 border-t border-border py-8 transition-colors hover:bg-muted"
      >
        <span className="flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">Ďalej</span>
          <span className="type-display text-[clamp(1.75rem,3.5vw,2.5rem)] leading-none">{next.label}</span>
        </span>
        <Arrow className="size-8 shrink-0 transition-transform group-hover:translate-x-1.5" />
      </Link>
    </div>
  );
}
