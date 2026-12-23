import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { getSessionUser } from "@/lib/auth/session";
import { BRAND, OPERATOR } from "@/lib/brand";
import { LEGAL } from "@/lib/legal";
import { LEGAL_PAGES } from "@/lib/legal-pages";

const LINKS = [
  ["/#hackathon", "Hackathon"],
  ["/ako-to-funguje", "Ako to funguje"],
  ["/porota", "Porota a hodnotenie"],
  ["/faq", "Časté otázky"],
  ["/kontakt", "Kontakt"],
] as const;

export async function SiteFooter() {
  const user = await getSessionUser();
  const { name, seat, ico } = LEGAL.operator;
  return (
    <footer className="border-t border-border">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1fr_auto] lg:px-10">
        <div className="flex flex-col gap-5">
          <Logo className="self-start" />
          <p className="max-w-sm text-[15px] text-muted-foreground">
            Víkendový online hackathon. Účasť je zadarmo, od 18 rokov.
          </p>
        </div>
        <nav aria-label="Pätička" className="grid gap-x-12 gap-y-2 text-[15px] text-muted-foreground sm:grid-cols-2">
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href} className="transition-colors hover:text-foreground">
              {label}
            </Link>
          ))}
          <Link href={user ? "/dashboard" : "/login"} className="transition-colors hover:text-foreground">
            {user ? "Dashboard" : "Prihlásiť sa"}
          </Link>
        </nav>
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap justify-between gap-x-8 gap-y-3 px-4 py-5 text-[13px] text-muted-foreground sm:px-6 lg:px-10">
          <p>
            © {new Date().getFullYear()} {BRAND.name} · Web prevádzkuje{" "}
            {name ? [name, seat, ico && `IČO ${ico}`].filter(Boolean).join(", ") : OPERATOR}
          </p>
          <nav aria-label="Právne dokumenty v pätičke" className="flex flex-wrap gap-x-6 gap-y-2">
            {LEGAL_PAGES.map((p) => (
              <Link key={p.href} href={p.href} className="underline-offset-4 hover:text-foreground hover:underline">
                {p.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}
