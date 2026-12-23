import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EmptyState, HackathonCard, SectionTitle, SetupNotice } from "@/components/features/hackathon-bits";
import { hasRole } from "@/lib/auth/roles";
import { requireUser } from "@/lib/auth/session";
import { listJudgeHackathons } from "@/lib/db/queries/judging";
import { isDatabaseConfigured } from "@/lib/env";

export const metadata: Metadata = { title: "Hodnotenie" };

export default async function JudgeHomePage() {
  const user = await requireUser("/judge");
  if (!hasRole(user.profile?.role, "judge")) redirect("/dashboard?error=forbidden");
  if (!isDatabaseConfigured()) return <SetupNotice />;
  const list = await listJudgeHackathons(user);
  const judging = list.filter((h) => h.status === "judging");
  const other = list.filter((h) => h.status !== "judging");

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-4">
        <SectionTitle as="h1" eyebrow="Porota">
          Hodnotenie projektov
        </SectionTitle>
        <p className="max-w-2xl text-lg text-muted-foreground">
          Každý projekt ohodnotíš podľa kritérií poroty. Hodnotenie môžeš meniť, kým organizátor nezverejní výsledky.
        </p>
      </div>

      {list.length === 0 ? (
        <EmptyState title="Zatiaľ ťa nepriradili k žiadnemu hackathonu.">
          <p>Keď ťa organizátor pridá do poroty, hackathon sa zobrazí tu.</p>
        </EmptyState>
      ) : (
        <>
          <section className="flex flex-col gap-4" aria-labelledby="judging-now">
            <h2 id="judging-now" className="type-label text-muted-foreground">
              Práve sa hodnotí
            </h2>
            {judging.length === 0 ? (
              <p className="text-muted-foreground">
                Nič. Hodnotenie sa otvorí, keď organizátor prepne hackathon do fázy „Hodnotí sa“.
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {judging.map((h) => (
                  <HackathonCard key={h.id} h={h} href={`/judge/${h.slug}`} cta="Hodnotiť projekty" />
                ))}
              </div>
            )}
          </section>
          {other.length > 0 && (
            <section className="flex flex-col gap-4" aria-labelledby="judging-other">
              <h2 id="judging-other" className="type-label text-muted-foreground">
                Ostatné hackathony
              </h2>
              <div className="grid gap-4 md:grid-cols-2">
                {other.map((h) => (
                  <HackathonCard key={h.id} h={h} href={`/judge/${h.slug}`} cta="Prehľad projektov" />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
