import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/features/action-form";
import { SectionTitle, StatusBadge } from "@/components/features/hackathon-bits";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ActionState } from "@/lib/actions/result";
import { isOrganizer, requireAdminArea, requireHackathonManager } from "@/lib/auth/hackathon-access";
import { getSessionUser } from "@/lib/auth/session";
import { getHackathonById, getHackathonStats } from "@/lib/db/queries/hackathons";
import type { Hackathon } from "@/lib/db/schema";
import { missingLegalFacts } from "@/lib/legal";
import { cn, isUuid } from "@/lib/utils";
import { counted } from "@/lib/format";

/** Checks access itself: on client navigation Next can render a page without re-running the admin layout. */
export async function loadAdminHackathon(id: string) {
  await requireAdminArea();
  if (!isUuid(id)) notFound();
  await requireHackathonManager(id);
  const h = await getHackathonById(id);
  if (!h) notFound();
  return h;
}

const TABS = [
  ["overview", "Prehľad", ""],
  ["settings", "Nastavenie", "/settings"],
  ["program", "Program", "/program"],
  ["teams", "Tímy", "/teams"],
  ["participants", "Účastníci a projekty", "/participants"],
  ["announcements", "Oznamy", "/announcements"],
  ["judging", "Hodnotenie", "/judging"],
] as const;

/** Title, status, stats and section tabs shared by every admin page of one hackathon. */
export async function AdminHackathonHeader({ h, current }: { h: Hackathon; current: (typeof TABS)[number][0] }) {
  const [stats, user] = await Promise.all([getHackathonStats(h.id), getSessionUser()]);
  const missing = isOrganizer(user) ? missingLegalFacts() : [];
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Link href="/admin" className="text-xs text-muted-foreground tabular-nums">
            ← Admin
          </Link>
          <SectionTitle as="h1">{h.title}</SectionTitle>
          <div className="flex items-center gap-3">
            <StatusBadge status={h.status} />
            {h.kind === "hosted" && <Badge variant="outline">Hostovaný</Badge>}
            <span className="text-xs text-muted-foreground tabular-nums">
              {stats.registered} registrovaných · {counted(stats.teamCount, "tím", "tímy", "tímov")} ·{" "}
              {counted(stats.submitted, "odovzdaný projekt", "odovzdané projekty", "odovzdaných projektov")}
            </span>
          </div>
        </div>
        <Button asChild variant="outline">
          <Link href={`/hackathons/${h.slug}`}>Verejná stránka →</Link>
        </Button>
      </div>
      {missing.length > 0 && (
        <details className="rounded-xl border border-warning/50 bg-card p-4 text-[15px]">
          <summary className="cursor-pointer font-semibold">
            Právne dokumenty webu ešte neplatia, chýba {missing.length} údajov. Registráciu otvor až po ich doplnení.
          </summary>
          <p className="mt-2 text-muted-foreground">{missing.join(", ")}. Dopĺňajú sa v súbore src/lib/legal.ts.</p>
        </details>
      )}
      <nav aria-label="Sekcie hackathonu" className="flex gap-1 overflow-x-auto shadow-[inset_0_-1px_0_var(--border)]">
        {TABS.map(([key, label, path]) => (
          <Link
            key={key}
            href={`/admin/hackathons/${h.id}${path}`}
            aria-current={key === current ? "page" : undefined}
            className={cn(
              "border-b px-4 py-3 text-[15px] font-semibold whitespace-nowrap transition-colors",
              key === current
                ? "border-spark text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

export function DeleteButton({
  action,
  hackathonId,
  id,
  what,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  hackathonId: string;
  id: string;
  what: string;
}) {
  return (
    <ActionForm action={action} submitLabel="Odstrániť" variant="ghost" size="sm" confirm={`Odstrániť ${what}?`}>
      <input type="hidden" name="hackathonId" value={hackathonId} />
      <input type="hidden" name="id" value={id} />
    </ActionForm>
  );
}

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

/** Up / down arrows for a sortable list (categories, criteria, public people). */
export function MoveButtons({
  action,
  fields,
  first,
  last,
  what,
}: {
  action: Action;
  /** hidden inputs that identify the item */
  fields: Record<string, string>;
  first: boolean;
  last: boolean;
  what: string;
}) {
  const hidden = Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />);
  return (
    <div className="flex">
      {(["up", "down"] as const).map((direction) =>
        (direction === "up" ? first : last) ? (
          <span key={direction} className="w-9" aria-hidden />
        ) : (
          <ActionForm
            key={direction}
            action={action}
            submitLabel={direction === "up" ? "↑" : "↓"}
            pendingLabel="…"
            variant="ghost"
            size="sm"
            quiet
            className="gap-1"
            ariaLabel={`${what}: posunúť ${direction === "up" ? "vyššie" : "nižšie"}`}
          >
            {hidden}
            <input type="hidden" name="direction" value={direction} />
          </ActionForm>
        ),
      )}
    </div>
  );
}

/** A row with an "Upraviť" disclosure holding the edit form, so lists stay short until something is edited. */
export function EditRow({
  summary,
  actions,
  children,
}: {
  summary: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="relative border-t border-border pt-3 first:border-t-0 first:pt-0">
      <details className="group">
        <summary
          className={cn(
            "flex cursor-pointer list-none items-start justify-between gap-2 [&::-webkit-details-marker]:hidden",
            actions && "pr-24",
          )}
        >
          <span className="min-w-0">{summary}</span>
          <span className="shrink-0 rounded-sm px-2 py-1 text-sm font-semibold text-spark group-open:text-muted-foreground">
            <span className="group-open:hidden">Upraviť</span>
            <span className="hidden group-open:inline">Zavrieť</span>
          </span>
        </summary>
        <div className="mt-3 border-l border-spark pl-4">{children}</div>
      </details>
      {/* next to the summary, not inside it: a button in a button can't be reached by a screen reader */}
      {actions && <div className="absolute top-2 right-0">{actions}</div>}
    </div>
  );
}
