import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { EventTabs } from "@/components/event/event-tabs";
import { CountdownText } from "@/components/features/countdown";
import { SetupNotice, StatusBadge } from "@/components/features/hackathon-bits";
import { SiteShell } from "@/components/layout/site-shell";
import { EventRulesBar } from "@/components/legal/event-rules-bar";
import type { SessionUser } from "@/lib/auth/session";
import { getRegistration } from "@/lib/db/queries/hackathons";
import { BRAND } from "@/lib/brand";
import { getJudgeAccess } from "@/lib/db/queries/judging";
import type { Hackathon } from "@/lib/db/schema";
import { isDatabaseConfigured } from "@/lib/env";
import { eventPath } from "@/lib/hackathon/event-path";
import { loadPublicHackathon } from "@/lib/hackathon/page-context";
import { nextMilestone } from "@/lib/hackathon/rules";

export const metadata: Metadata = { title: { default: "Event", template: `%s · Event · ${BRAND.name}` } };

const CTA =
  "bg-primary text-primary-foreground hover:bg-accent px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-[background-color,box-shadow] rounded-full";

/** The action that matters most for whoever is looking: organize, judge, go to my lobby or join. */
async function primaryAction(h: Hackathon, user: SessionUser | null, isStaff: boolean) {
  if (!user) return { href: `/hackathons/${h.slug}`, label: "Zapoj sa" };
  if (isStaff) return { href: `/admin/hackathons/${h.id}`, label: "Admin eventu" };
  const [judge, registration] = await Promise.all([getJudgeAccess(h.id, user), getRegistration(h.id, user.id)]);
  if (judge.allowed && (h.status === "judging" || h.status === "live"))
    return { href: `/judge/${h.slug}`, label: "Hodnotiť" };
  if (registration?.status === "approved") return { href: `/hackathons/${h.slug}/lobby`, label: "Moje lobby" };
  return { href: `/hackathons/${h.slug}`, label: "Zapoj sa" };
}

/**
 * Event hub shell of one hackathon: dark bar with its name, status, the next milestone and the tabs. Public; a draft
 * opens only for its host and organizers (loadPublicHackathon).
 */
export default async function EventLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  if (!isDatabaseConfigured())
    return (
      <SiteShell>
        <SetupNotice />
      </SiteShell>
    );
  const { h, user, isStaff } = await loadPublicHackathon((await params).slug);
  const milestone = nextMilestone(h);
  const action = await primaryAction(h, user, isStaff);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border">
        <div className="flex flex-wrap items-center gap-x-7 gap-y-2 px-4 pt-3 sm:px-6 lg:h-[72px] lg:flex-nowrap lg:px-10 lg:pt-0">
          <Logo />
          <div className="flex min-w-0 flex-1 items-center gap-3.5 lg:flex-none">
            <Link href={eventPath(h.slug)} className="truncate text-[17px] font-semibold hover:text-muted-foreground">
              {h.title}
            </Link>
            <span className="hidden sm:inline-flex">
              <StatusBadge status={h.status} />
            </span>
          </div>
          <div className="ml-auto flex items-center gap-5 lg:order-last">
            {/* hidden on mid-size screens, where it would push the last tab out of view */}
            {milestone && (
              <span className="hidden text-sm whitespace-nowrap text-panel-muted tabular-nums md:inline lg:hidden 2xl:inline">
                {milestone.label}{" "}
                <CountdownText target={milestone.at.toISOString()} className="font-semibold text-foreground" />
              </span>
            )}
            {h.discordUrl && (
              <a
                href={h.discordUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-full border border-input px-3.5 py-2 text-sm font-semibold whitespace-nowrap transition-colors hover:bg-foreground hover:text-background"
              >
                Discord <span aria-hidden>↗</span>
                <span className="sr-only"> (otvorí sa v novom okne)</span>
              </a>
            )}
            <Link href={action.href} className={CTA}>
              {action.label}
            </Link>
          </div>
          <EventTabs base={eventPath(h.slug)} />
        </div>
      </header>
      <main id="obsah" tabIndex={-1} className="w-full flex-1 px-4 py-8 outline-none sm:px-6 lg:px-10 lg:py-10">
        {children}
      </main>
      <EventRulesBar />
    </div>
  );
}
