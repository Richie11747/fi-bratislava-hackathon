import Link from "next/link";
import { SiteShell } from "@/components/layout/site-shell";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <SiteShell>
      <div className="flex flex-col items-start gap-6 py-10">
        <p className="type-label text-muted-foreground">Chyba 404</p>
        <h1 className="type-display text-[clamp(2.5rem,7vw,4.5rem)] leading-[0.95]">
          Táto stránka
          <br />
          neexistuje.
        </h1>
        <p className="max-w-xl text-lg text-muted-foreground">
          Odkaz je možno starý alebo hackathon ešte nie je zverejnený. Skús to z úvodnej stránky.
        </p>
        <Button asChild>
          <Link href="/#hackathon">Na úvod</Link>
        </Button>
      </div>
    </SiteShell>
  );
}
