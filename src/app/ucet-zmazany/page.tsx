import type { Metadata } from "next";
import Link from "next/link";
import { SiteShell } from "@/components/layout/site-shell";

export const metadata: Metadata = { title: "Účet zmazaný", robots: { index: false } };

/** Where deleteAccount sends the user: a clear confirmation instead of a silent jump to the landing page. */
export default function AccountDeletedPage() {
  return (
    <SiteShell>
      <div className="mx-auto flex max-w-xl flex-col gap-5 py-10">
        <p className="type-label text-muted-foreground">Hotovo</p>
        <h1 className="type-display text-[clamp(2.5rem,6vw,4rem)] leading-[0.95]">Účet je zmazaný.</h1>
        <p className="text-lg leading-normal text-muted-foreground">
          Tvoj profil, registrácie a členstvá v tímoch sme odstránili. Ak sa budeš chcieť zapojiť znova, stačí sa
          prihlásiť a vytvoríme nový účet.
        </p>
        <Link href="/" className="self-start link-underline font-semibold">
          Späť na úvod
        </Link>
      </div>
    </SiteShell>
  );
}
