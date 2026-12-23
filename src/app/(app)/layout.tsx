import { SiteShell } from "@/components/layout/site-shell";
import { requireUser } from "@/lib/auth/session";

/** Everything under (app) requires a signed-in user. Middleware redirects too; this is the authoritative check. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return <SiteShell>{children}</SiteShell>;
}
