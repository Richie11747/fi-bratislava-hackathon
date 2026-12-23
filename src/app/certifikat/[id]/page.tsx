import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SunMark } from "@/components/brand/dawn";
import { CertificateActions } from "@/components/features/certificate-actions";
import { getCertificate } from "@/lib/db/queries/certificates";
import { BRAND } from "@/lib/brand";
import { isDatabaseConfigured } from "@/lib/env";
import { registrationsExpireAt } from "@/lib/hackathon/retention";
import { formatDate } from "@/lib/time";

// Shared by link as proof; not something search engines should list.
export const metadata: Metadata = { title: "Certifikát", robots: { index: false, follow: false } };

export default async function CertificatePage({ params }: { params: Promise<{ id: string }> }) {
  if (!isDatabaseConfigured()) notFound();
  const { id } = await params;
  const c = await getCertificate(id);
  if (!c) notFound();

  const name = c.fullName?.trim() || "Účastník hackathonu";
  const project = [c.projectTitle, c.teamName && c.teamName !== c.projectTitle ? `tím ${c.teamName}` : null]
    .filter(Boolean)
    .join(" · ");
  const expiresAt = registrationsExpireAt({ status: c.hackathonStatus, endsAt: c.endsAt });

  return (
    <main id="obsah" tabIndex={-1} className="min-h-dvh bg-muted px-4 py-8 print:bg-white print:p-0">
      <style>{`@page { size: A4 landscape; margin: 0 }`}</style>
      <div className="mx-auto flex max-w-5xl flex-col gap-6 print:max-w-none">
        <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
          <Link href="/dashboard" className="link-underline text-sm font-semibold">
            ← Dashboard
          </Link>
          <CertificateActions />
        </div>
        {expiresAt && (
          <p className="text-sm text-muted-foreground print:hidden">
            Odkaz funguje do {formatDate(expiresAt)}, potom registrácie podľa zásad ochrany údajov mažeme. Ulož si
            certifikát ako PDF.
          </p>
        )}

        <article
          aria-label={`Certifikát: ${name}, ${c.hackathonTitle}`}
          className="paper relative grid aspect-[297/210] w-full grid-cols-[30%_1fr] overflow-hidden rounded-2xl border border-border bg-background text-foreground print:h-[210mm] print:w-[297mm] print:rounded-none print:border-0"
        >
          <div className="dark relative flex flex-col justify-between overflow-hidden bg-background p-[4%] text-foreground">
            <span className="type-display text-[clamp(0.9rem,2.4vw,1.75rem)] leading-none">{BRAND.name}</span>
            <SunMark className="mx-auto w-[86%]" />
            <span className="relative text-[clamp(0.5rem,1.1vw,0.75rem)] font-semibold text-ember tabular-nums">
              {formatDate(c.startsAt)}
              <br />
              online
            </span>
          </div>

          <div className="flex flex-col justify-between p-[5%]">
            <div className="flex flex-col gap-[0.6em] text-[clamp(0.6rem,1.6vw,1.1rem)]">
              <span className="text-[0.75em] font-semibold tabular-nums">
                Certifikát · {c.award.kind === "participant" && c.award.title === "Účasť" ? "o účasti" : "o umiestnení"}
              </span>
              <span className="type-display text-[3.4em] leading-[0.9] tracking-[-0.04em]">{c.award.title}</span>
            </div>

            <div className="flex flex-col gap-[0.5em] text-[clamp(0.6rem,1.6vw,1.1rem)]">
              <span className="text-[0.9em] text-muted-foreground">Udeľuje sa</span>
              <span className="border-b border-border pb-[0.2em] type-display text-[2.6em] leading-none">{name}</span>
              <span className="text-[1em] leading-snug">
                za {c.award.kind === "participant" ? "účasť na" : "umiestnenie na"} <strong>{c.hackathonTitle}</strong>.{" "}
                {c.award.line}
              </span>
              {project && <span className="text-[0.9em] text-muted-foreground">Projekt: {project}</span>}
            </div>

            <div className="flex items-end justify-between gap-4 text-[clamp(0.45rem,1vw,0.75rem)]">
              <div className="flex flex-col gap-1">
                <span className="w-[16em] border-t border-border pt-1 font-semibold">{c.organizer}</span>
                <span className="text-muted-foreground">organizátor</span>
              </div>
              <span className="text-right break-all text-muted-foreground tabular-nums">
                Overenie: /certifikat/{c.registrationId}
              </span>
            </div>
          </div>
        </article>
      </div>
    </main>
  );
}
