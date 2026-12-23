import { BRAND, FI_APPROVED } from "@/lib/brand";

/** Says on every page that this is a proposal, until Founder Institute confirms it (lib/brand.ts). */
export function PreviewNotice() {
  if (FI_APPROVED) return null;
  return (
    <p
      role="note"
      className="border-b border-border bg-spark-soft px-4 py-2 text-center text-[13px] text-spark-soft-foreground print:hidden"
    >
      Ukážka pre {BRAND.host}. Názov a cenu zatiaľ nepotvrdili.
    </p>
  );
}
