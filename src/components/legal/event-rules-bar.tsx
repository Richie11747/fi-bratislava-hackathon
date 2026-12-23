import Link from "next/link";
import { CONTACT_EMAIL } from "@/lib/contact";
import { LEGAL_PAGES } from "@/lib/legal-pages";

/**
 * Bottom bar of the lobby and the event hub: the rules, the code of conduct and the privacy policy are one click
 * away during the whole event, with a way to report a problem.
 */
export function EventRulesBar() {
  const report = CONTACT_EMAIL
    ? `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Nahlásenie problému")}`
    : "/kontakt";
  return (
    <footer className="border-t border-border px-4 py-5 sm:px-6 lg:px-10">
      <nav aria-label="Pravidlá eventu" className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {LEGAL_PAGES.filter((p) => p.href !== "/cookies").map((p) => (
          <Link key={p.href} href={p.href} className="text-muted-foreground underline-offset-4 hover:underline">
            {p.label}
          </Link>
        ))}
        <a href={report} className="font-semibold underline underline-offset-4">
          Nahlásiť problém
        </a>
      </nav>
    </footer>
  );
}
