"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

/** Print (= save as PDF in every browser) and copy the verification link. Hidden when printing. */
export function CertificateActions() {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-3 print:hidden">
      <Button onClick={() => window.print()}>Stiahnuť PDF / vytlačiť</Button>
      <Button
        variant="outline"
        onClick={async () => {
          await navigator.clipboard.writeText(window.location.href);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? "Odkaz skopírovaný ✓" : "Kopírovať odkaz"}
      </Button>
      <span role="status" className="sr-only">
        {copied ? "Odkaz skopírovaný" : ""}
      </span>
    </div>
  );
}
