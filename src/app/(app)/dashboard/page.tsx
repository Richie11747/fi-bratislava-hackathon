import type { Metadata } from "next";
import Link from "next/link";
import { SetupNotice, StatusBadge } from "@/components/features/hackathon-bits";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { canEnterAdmin } from "@/lib/auth/hackathon-access";
import { hasRole, ROLE_LABEL } from "@/lib/auth/roles";
import { requireUser } from "@/lib/auth/session";
import { listMyCertificateIds } from "@/lib/db/queries/certificates";
import { listDashboard } from "@/lib/db/queries/teams";
import { isDatabaseConfigured } from "@/lib/env";
import { formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser("/dashboard");
  const { error } = await searchParams;
  const name = user.profile?.fullName || user.email;
  const role = user.profile?.role ?? "participant";
  const [rows, certificates, manages] = isDatabaseConfigured()
    ? await Promise.all([listDashboard(user.id), listMyCertificateIds(user.id), canEnterAdmin(user)])
    : [null, new Map<string, string>(), false];

  return (
    <div className="flex flex-col gap-8">
      {error === "forbidden" && <p className="text-sm text-destructive">Na túto sekciu nemáš oprávnenie.</p>}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-muted-foreground tabular-nums">Dashboard</p>
          <h1 className="text-3xl font-semibold tracking-tight">Ahoj, {name}</h1>
        </div>
        <Badge variant="outline" className="border-spark text-spark">
          {ROLE_LABEL[role]}
        </Badge>
      </div>

      {(hasRole(role, "judge") || manages) && (
        <div className="grid gap-4 md:grid-cols-2">
          {hasRole(role, "judge") && (
            <Link href="/judge" className="flex lift flex-col gap-2 rounded-2xl border border-border bg-card p-6">
              <span className="type-label text-muted-foreground">Porota</span>
              <span className="type-display text-h4">Hodnotenie projektov →</span>
              <span className="text-sm text-muted-foreground">Ohodnoť odovzdané projekty podľa kritérií.</span>
            </Link>
          )}
          {manages && (
            <Link href="/admin" className="flex lift flex-col gap-2 rounded-2xl border border-border bg-card p-6">
              <span className="type-label text-muted-foreground">Organizácia</span>
              <span className="type-display text-h4">
                {hasRole(role, "organizer") ? "Správa hackathonov" : "Moje hackathony"} →
              </span>
              <span className="text-sm text-muted-foreground">Agenda, oznamy, porota, kritériá a výsledky.</span>
            </Link>
          )}
        </div>
      )}

      {rows === null ? (
        <SetupNotice />
      ) : rows.length === 0 && (hasRole(role, "judge") || manages) ? null : rows.length === 0 ? (
        <Card className="glass">
          <CardHeader>
            <CardTitle>Ešte nie si na hackathone</CardTitle>
            <CardDescription>Zaregistruj sa a zlož tím.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className="">
              <Link href="/#hackathon">Pozrieť hackathon</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rows.map((r) => {
            const base = `/hackathons/${r.hackathon.slug}`;
            return (
              <Card key={r.hackathon.id} className="glass">
                <CardHeader className="gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge status={r.hackathon.status} />
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {formatDateTime(r.hackathon.startsAt)}
                    </span>
                  </div>
                  <CardTitle className="text-xl">
                    <Link href={base} className="hover:text-spark">
                      {r.hackathon.title}
                    </Link>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Tím</span>
                    <span>{r.teamName ?? "Bez tímu"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Projekt</span>
                    <span>
                      {r.submittedAt ? (
                        <span className="text-success">Odovzdaný</span>
                      ) : r.submissionTitle ? (
                        <span className="text-warning">Koncept</span>
                      ) : (
                        "–"
                      )}
                    </span>
                  </div>
                  <div className="flex gap-2 pt-2">
                    <Button asChild size="sm" variant={r.teamId ? "outline" : "default"}>
                      <Link href={`${base}/team`}>{r.teamId ? "Môj tím" : "Nájsť / založiť tím"}</Link>
                    </Button>
                    {certificates.has(r.hackathon.id) ? (
                      <Button asChild size="sm">
                        <Link href={`/certifikat/${certificates.get(r.hackathon.id)}`}>Certifikát</Link>
                      </Button>
                    ) : (
                      r.teamId && (
                        <Button asChild size="sm">
                          <Link href={`${base}/submit`}>Odovzdanie</Link>
                        </Button>
                      )
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
