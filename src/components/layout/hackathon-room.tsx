import Link from "next/link";
import { EventRulesBar } from "@/components/legal/event-rules-bar";
import { Logo } from "@/components/brand/logo";
import { CountdownText } from "@/components/features/countdown";
import { initials, StatusBadge } from "@/components/features/hackathon-bits";
import type { SessionUser } from "@/lib/auth/session";
import type { Hackathon } from "@/lib/db/schema";
import { cn } from "@/lib/utils";

const ROOM_TABS = [
  ["lobby", "Lobby"],
  ["teams", "Tímy"],
  ["submit", "Odovzdanie"],
  ["results", "Výsledky"],
  ["projects", "Projekty"],
] as const;

type RoomTab = (typeof ROOM_TABS)[number][0];

/** What the app bar counts down to: the start while it is ahead, then the submission deadline. */
function barTarget(h: Hackathon, now = new Date()): { label: string; at: Date } | null {
  if (h.status === "judging" || h.status === "finished") return null;
  if (h.startsAt && h.startsAt > now) return { label: "Štart o", at: h.startsAt };
  if (h.submissionDeadline && h.submissionDeadline > now) return { label: "Odovzdanie o", at: h.submissionDeadline };
  return null;
}

/**
 * The hackathon "room": dark app bar (logo, title, status, tabs, countdown, avatar) + full-width content.
 * Used by lobby, teams, my team, submission and results.
 */
export function HackathonRoom({
  h,
  user,
  current,
  children,
}: {
  h: Hackathon;
  user: SessionUser | null;
  current: RoomTab | null;
  children: React.ReactNode;
}) {
  const target = barTarget(h);
  const me = user ? initials(user.profile?.fullName || user.email, "TY") : null;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border">
        <div className="flex flex-wrap items-center gap-x-7 gap-y-2 px-4 pt-3 sm:px-6 lg:h-[72px] lg:flex-nowrap lg:px-10 lg:pt-0">
          <Logo />
          <div className="flex min-w-0 items-center gap-3.5">
            <Link
              href={`/hackathons/${h.slug}`}
              className="truncate text-[17px] font-semibold hover:text-muted-foreground"
            >
              {h.title}
            </Link>
            <StatusBadge status={h.status} />
          </div>
          <div className="ml-auto flex items-center gap-5 lg:order-last">
            {target && (
              <span className="hidden text-sm text-panel-muted tabular-nums sm:inline">
                {target.label}{" "}
                <CountdownText target={target.at.toISOString()} className="font-semibold text-foreground" />
              </span>
            )}
            {me && (
              <Link
                href="/dashboard"
                aria-label={`${me}: tvoj profil a dashboard`}
                className="flex size-9 items-center justify-center rounded-full bg-ember text-[13px] font-semibold text-ink"
              >
                {me}
              </Link>
            )}
          </div>
          <nav
            aria-label="Hackathon"
            className="-mb-px flex w-full gap-7 overflow-x-auto text-[15px] font-semibold lg:ml-6 lg:w-auto"
          >
            {ROOM_TABS.map(([tab, label]) => (
              <Link
                key={tab}
                href={`/hackathons/${h.slug}/${tab}`}
                aria-current={current === tab ? "page" : undefined}
                className={cn(
                  "border-b pt-3 pb-3 whitespace-nowrap transition-colors lg:pt-[24px] lg:pb-[21px]",
                  current === tab
                    ? "border-spark text-foreground"
                    : "border-transparent text-panel-muted hover:text-foreground",
                )}
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main id="obsah" tabIndex={-1} className="w-full flex-1 px-4 py-8 outline-none sm:px-6 lg:px-10">
        {children}
      </main>
      <EventRulesBar />
    </div>
  );
}
