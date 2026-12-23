/** Keeps a wide table inside the page: scrolls sideways, reachable by keyboard, announced by its label. */
export function ScrollRegion({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div
      role="region"
      aria-label={`${label} (posúvateľná tabuľka)`}
      tabIndex={0}
      // relative: sr-only cells are absolutely positioned and would otherwise widen the whole page
      className="relative overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
    >
      {children}
    </div>
  );
}
