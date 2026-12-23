import type { Metadata } from "next";
import { ActionForm, Field } from "@/components/features/action-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { deleteAnnouncement, postAnnouncement } from "@/lib/actions/admin";
import { updateAnnouncement } from "@/lib/actions/admin-manage";
import { isDiscordWebhookUrl } from "@/lib/discord";
import { getHackathonContent } from "@/lib/db/queries/hackathons";
import { formatDateTime } from "@/lib/time";
import { AdminHackathonHeader, DeleteButton, EditRow, loadAdminHackathon } from "../admin-bits";

export const metadata: Metadata = { title: "Oznamy" };

export default async function AdminAnnouncementsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const h = await loadAdminHackathon(id);
  const { announcements } = await getHackathonContent(h.id);

  return (
    <div className="flex flex-col gap-8">
      <AdminHackathonHeader h={h} current="announcements" />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <Card className="h-fit glass">
          <CardHeader>
            <CardTitle>Nový oznam</CardTitle>
            <CardDescription>
              Účastníci ho uvidia okamžite v lobby aj v hube.
              {isDiscordWebhookUrl(process.env.DISCORD_WEBHOOK_URL) && " Zverejnený oznam sa pošle aj na Discord."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ActionForm action={postAnnouncement} submitLabel="Zverejniť" resetOnSuccess>
              <input type="hidden" name="hackathonId" value={h.id} />
              <Field label="Text oznamu" name="body">
                <Textarea id="body" name="body" rows={4} />
              </Field>
              <Checkbox name="pinned" label="Pripnúť navrch" />
            </ActionForm>
          </CardContent>
        </Card>

        <Card className="glass">
          <CardHeader>
            <CardTitle>Zverejnené ({announcements.length})</CardTitle>
            <CardDescription>Úprava sa prejaví hneď. Na Discord sa znova neposiela.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {announcements.length === 0 && <p className="text-sm text-muted-foreground">Zatiaľ žiadne oznamy.</p>}
            {announcements.map((a) => (
              <EditRow
                key={a.id}
                summary={
                  <>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {a.pinned && "📌 "}
                      {formatDateTime(a.createdAt)}
                    </span>
                    <span className="line-clamp-3 block text-sm whitespace-pre-line">{a.body}</span>
                  </>
                }
              >
                <ActionForm action={updateAnnouncement}>
                  <input type="hidden" name="hackathonId" value={h.id} />
                  <input type="hidden" name="id" value={a.id} />
                  <Field label="Text oznamu" name="body" id={`body-${a.id}`}>
                    <Textarea id={`body-${a.id}`} name="body" rows={4} defaultValue={a.body} />
                  </Field>
                  <Checkbox name="pinned" label="Pripnúť navrch" defaultChecked={a.pinned} id={`pinned-${a.id}`} />
                </ActionForm>
                <div className="mt-3">
                  <DeleteButton action={deleteAnnouncement} hackathonId={h.id} id={a.id} what="oznam" />
                </div>
              </EditRow>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
