import { FI_APPROVED } from "@/lib/brand";

/** Next to the main prize until Founder Institute confirms it (lib/brand.ts). */
export function PrizePending() {
  if (FI_APPROVED) return null;
  return <p className="text-[13px] font-semibold text-ember">Cena čaká na potvrdenie od Founder Institute.</p>;
}
