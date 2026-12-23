import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

/** The name in plain text with the sun for its full stop: the FI logo waits for their approval. */
export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={cn(
        "inline-flex min-h-11 shrink-0 items-center text-[19px] font-semibold tracking-[-0.03em]",
        className,
      )}
    >
      <span aria-hidden>
        {BRAND.short}
        <span className="text-spark">.</span>
      </span>
      <span className="sr-only">{BRAND.name}, domov</span>
    </Link>
  );
}
