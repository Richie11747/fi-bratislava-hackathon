import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { canEnterAdmin } from "@/lib/auth/hackathon-access";
import { hasRole } from "@/lib/auth/roles";
import { getSessionUser } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

const linkClass = "inline-flex min-h-11 items-center px-2 transition-colors hover:text-foreground";

/**
 * Header of the public and account pages (hackathon rooms have their own bar). On the home page it lies over the
 * night sky (`overlay`), elsewhere it stands above the page.
 */
export async function SiteHeader({ overlay = false }: { overlay?: boolean }) {
  const user = await getSessionUser();

  return (
    <header className={overlay ? "absolute inset-x-0 top-0 z-10" : "border-b border-border"}>
      <div
        className={cn(
          "mx-auto flex w-full items-center justify-between gap-4 py-3 md:py-4",
          overlay ? "max-w-[1120px] px-[22px] md:px-10" : "max-w-7xl px-4 sm:px-6 lg:px-10",
        )}
      >
        <Logo />
        <nav
          aria-label="Hlavná navigácia"
          className="flex flex-wrap items-center justify-end gap-x-2 text-sm text-muted-foreground md:gap-x-4"
        >
          <Link href="/#hackathon" className={linkClass}>
            Hackathon
          </Link>
          <Link href="/ako-to-funguje" className={cn(linkClass, "hidden lg:inline-flex")}>
            Ako to funguje
          </Link>
          <Link href="/porota" className={cn(linkClass, "hidden md:inline-flex")}>
            Porota
          </Link>
          {user ? (
            <>
              <Link href="/dashboard" className={cn(linkClass, "text-foreground")}>
                Dashboard
              </Link>
              {hasRole(user.profile?.role, "judge") && (
                <Link href="/judge" className={linkClass}>
                  Hodnotenie
                </Link>
              )}
              {(await canEnterAdmin(user)) && (
                <Link href="/admin" className={linkClass}>
                  Admin
                </Link>
              )}
              <Link href="/profile" className={linkClass} aria-label="Môj profil">
                Profil
              </Link>
              <form action="/auth/signout" method="post">
                <button type="submit" className={cn(linkClass, "cursor-pointer")}>
                  Odhlásiť
                </button>
              </form>
            </>
          ) : (
            <Link href="/login" className={cn(linkClass, "text-foreground")}>
              Prihlásiť sa
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
