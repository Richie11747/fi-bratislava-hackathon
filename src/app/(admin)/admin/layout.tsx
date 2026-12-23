import { SiteShell } from "@/components/layout/site-shell";
import { requireAdminArea } from "@/lib/auth/hackathon-access";

/** Admin area: organizers, and hosts of a hackathon. Each page checks on its own what they may see. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdminArea();
  return <SiteShell wide>{children}</SiteShell>;
}
