/** Page width and heading styles shared by the landing and the info pages. */
export const SECTION = "mx-auto w-full max-w-7xl px-4 py-20 sm:px-6 lg:px-10";
export const H2 = "type-display text-[clamp(2rem,4.5vw,3.25rem)] leading-none";

/** A headline line that rises from behind its own edge; the padding keeps descenders and accents uncut. */
export function RisingLine({ children, delay, className }: { children: string; delay: number; className?: string }) {
  return (
    <span className="-mt-[0.12em] -mb-[0.16em] block overflow-hidden pt-[0.12em] pb-[0.2em]">
      <span className={`block animate-line-up ${className ?? ""}`} style={{ animationDelay: `${delay}ms` }}>
        {children}
      </span>
    </span>
  );
}

/** Opening of an info page: a two-part headline, a short lead and the sun coming up under it. */
export function PageIntro({ title, accent, lead }: { title: string; accent?: string; lead: string }) {
  return (
    <header className="lp-horizon">
      <div className="relative mx-auto w-full max-w-7xl px-4 pt-16 pb-32 sm:px-6 lg:px-10 lg:pt-24 lg:pb-40">
        <h1 className="max-w-[12ch] type-display text-[clamp(2.75rem,6.6vw,5.25rem)] leading-[0.92]">
          <RisingLine delay={100}>{title}</RisingLine>
          {accent && (
            <RisingLine delay={200} className="text-muted-foreground">
              {accent}
            </RisingLine>
          )}
        </h1>
        <p className="mt-8 max-w-xl animate-fade text-[clamp(1.0625rem,1.4vw,1.25rem)] leading-normal text-muted-foreground [animation-delay:0.5s]">
          {lead}
        </p>
      </div>
    </header>
  );
}
