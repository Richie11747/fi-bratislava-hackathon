import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/features/action-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { joinTeamByCode } from "@/lib/actions/teams";
import { requireUser } from "@/lib/auth/session";
import { getRegistration } from "@/lib/db/queries/hackathons";
import { getMembership, getTeamByInviteCode } from "@/lib/db/queries/teams";

export const metadata: Metadata = { title: "Pozvánka do tímu" };

export default async function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const normalized = code.toUpperCase();
  const user = await requireUser(`/join/${code}`);
  const row = await getTeamByInviteCode(normalized);

  if (!row || row.hackathon.status === "draft") {
    return (
      <Card className="mx-auto max-w-md glass">
        <CardHeader>
          <CardTitle>Pozvánka neplatí</CardTitle>
          <CardDescription>Kód je neplatný alebo ho líder tímu zmenil. Požiadaj o nový.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const { team, hackathon: h } = row;
  const [registration, membership] = await Promise.all([getRegistration(h.id, user.id), getMembership(h.id, user.id)]);

  return (
    <Card className="mx-auto max-w-md glass">
      <CardHeader>
        <CardDescription className="text-xs tabular-nums">{h.title}</CardDescription>
        <CardTitle className="text-2xl">Pozvánka do tímu {team.name}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {membership ? (
          <>
            <p className="text-sm text-muted-foreground">V tomto hackathone už si v tíme.</p>
            <Button asChild variant="outline">
              <Link href={`/hackathons/${h.slug}/team`}>Môj tím</Link>
            </Button>
          </>
        ) : registration?.status !== "approved" ? (
          <>
            <p className="text-sm text-muted-foreground">
              Najprv sa zaregistruj na hackathon, potom sa sem vráť cez ten istý odkaz.
            </p>
            <Button asChild className="">
              <Link href={`/hackathons/${h.slug}`}>Registrácia na hackathon</Link>
            </Button>
          </>
        ) : (
          <ActionForm action={joinTeamByCode} submitLabel="Pridať sa do tímu" pendingLabel="Pridávam…">
            <input type="hidden" name="code" value={normalized} />
          </ActionForm>
        )}
      </CardContent>
    </Card>
  );
}
