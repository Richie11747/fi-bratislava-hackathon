import { cn } from "@/lib/utils";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

/** Header + centered content + footer for ordinary pages (lists, account, admin, login). */
export function SiteShell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main
        id="obsah"
        tabIndex={-1}
        className={cn(
          "mx-auto w-full flex-1 px-4 py-10 outline-none sm:px-6 lg:px-10",
          wide ? "max-w-7xl" : "max-w-6xl",
        )}
      >
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
