/** Neutral placeholder shown by loading.tsx while a server page streams in. */
export function PageSkeleton({ label = "Načítavam…" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-6 py-4">
      <span className="sr-only">{label}</span>
      <div aria-hidden className="h-3 w-28 animate-pulse bg-border" />
      <div aria-hidden className="h-12 w-2/3 max-w-xl animate-pulse bg-border" />
      <div aria-hidden className="grid gap-4 md:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex h-36 flex-col gap-3 rounded-2xl border border-border bg-card p-6">
            <div className="h-3 w-24 animate-pulse bg-border" />
            <div className="h-6 w-3/4 animate-pulse bg-border" />
            <div className="h-3 w-1/2 animate-pulse bg-border" />
          </div>
        ))}
      </div>
    </div>
  );
}
