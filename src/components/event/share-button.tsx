"use client";

import { useState } from "react";

/** Shares the current page (native share sheet on phones, else copies the link). */
export function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // cancelled or unsupported: fall through to copying
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Skopíruj odkaz:", url);
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      className="inline-flex items-center gap-2 rounded-full border border-input px-4 py-2 text-sm font-semibold transition-colors hover:bg-foreground hover:text-background"
    >
      <span aria-hidden>{copied ? "✓" : "↗"}</span>
      <span aria-live="polite">{copied ? "Odkaz skopírovaný" : "Zdieľať"}</span>
    </button>
  );
}
