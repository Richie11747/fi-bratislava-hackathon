import { ScrollRegion } from "@/components/ui/scroll-region";
import { LEGAL, missingLegalFacts, type OrganizerFacts } from "@/lib/legal";

/** A fact from lib/legal.ts, or a visible gap when the organizer has not filled it in yet. */
export function Fact({ value, missing }: { value: string | null; missing: string }) {
  if (value) return <>{value}</>;
  return <mark className="bg-ember px-1 font-semibold text-ink">[doplniť: {missing}]</mark>;
}

/** The platform's contact, or the one of a hackathon's organizer. */
export function ContactEmail({ email = LEGAL.email }: { email?: string | null }) {
  if (!email) return <Fact value={null} missing="e-mail" />;
  return <a href={`mailto:${email}`}>{email}</a>;
}

/** "Firma s. r. o., so sídlom …, IČO …" of the platform's operator. */
export function Operator() {
  const { name, seat, ico, register } = LEGAL.operator;
  return (
    <>
      <Fact value={name} missing="obchodné meno" />, so sídlom <Fact value={seat} missing="adresa" />, IČO{" "}
      <Fact value={ico} missing="číslo" />, zápis: <Fact value={register} missing="register" />
    </>
  );
}

/** The organizer of one hackathon. A person without a company has no IČO, so it is printed only when given. */
export function OrganizerLine({ o }: { o: OrganizerFacts }) {
  return (
    <>
      <Fact value={o.name} missing="meno alebo firma" />, so sídlom alebo bydliskom{" "}
      <Fact value={o.seat} missing="adresa" />
      {o.ico && `, IČO ${o.ico}`}
      {o.register && `, zápis: ${o.register}`}
    </>
  );
}

type LegalSection = { id: string; title: string; body: React.ReactNode };

/** One legal document: title, a one-line summary, contents and numbered sections. */
export function LegalDoc({
  title,
  lead,
  sections,
  incomplete = false,
}: {
  title: string;
  lead: string;
  sections: LegalSection[];
  /** Something besides the platform's own facts is still missing (the hackathon's organizer or prize). */
  incomplete?: boolean;
}) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-10 lg:py-20">
      <h1 className="max-w-4xl type-display text-[clamp(2.5rem,6vw,4.5rem)] leading-[0.95]">{title}</h1>
      <p className="mt-5 max-w-2xl text-lg text-muted-foreground">{lead}</p>
      {(incomplete || missingLegalFacts().length > 0) && (
        <p role="note" className="mt-8 max-w-3xl rounded-xl border border-warning/50 bg-card p-4 text-[15px]">
          <strong>Návrh, zatiaľ neplatí.</strong> Zvýraznené miesta doplníme pred otvorením registrácie.
        </p>
      )}
      <div className="mt-12 grid gap-10 border-t border-border pt-10 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-16">
        <nav aria-label="Obsah dokumentu" className="lg:sticky lg:top-8 lg:self-start print:hidden">
          <ol className="flex flex-col gap-2 text-[15px]">
            {sections.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="flex gap-3 font-semibold hover:text-spark">
                  <span className="w-5 shrink-0 text-[13px] leading-6 text-muted-foreground tabular-nums">{i + 1}</span>
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="flex max-w-3xl min-w-0 flex-col gap-12">
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="scroll-mt-8">
              <h2 id={`${s.id}-title`} className="type-display text-h3">
                {i + 1}. {s.title}
              </h2>
              <div className="mt-4 flex flex-col gap-4 text-[17px] leading-relaxed [&_a]:underline [&_a]:underline-offset-4 [&_ol]:flex [&_ol]:list-decimal [&_ol]:flex-col [&_ol]:gap-3 [&_ol]:pl-6 [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-2 [&_ul]:pl-6">
                {s.body}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Scrollable table for the legal pages (purposes, cookies). */
export function LegalTable({ label, head, rows }: { label: string; head: string[]; rows: React.ReactNode[][] }) {
  return (
    <ScrollRegion label={label}>
      <table className="w-full min-w-[640px] border-collapse text-left text-[15px] leading-normal">
        <thead>
          <tr className="border-b border-border">
            {head.map((h) => (
              <th key={h} scope="col" className="py-2 pr-4 align-bottom font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, i) => (
            <tr key={i} className="border-b border-border align-top">
              {cells.map((c, j) =>
                j === 0 ? (
                  <th key={j} scope="row" className="py-3 pr-4 font-semibold">
                    {c}
                  </th>
                ) : (
                  <td key={j} className="py-3 pr-4">
                    {c}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollRegion>
  );
}
