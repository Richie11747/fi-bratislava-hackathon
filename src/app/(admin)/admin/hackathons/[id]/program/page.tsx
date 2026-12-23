import type { Metadata } from "next";
import { ActionForm, Field } from "@/components/features/action-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { addMentorSlot, addScheduleItem, deleteMentorSlot, deleteScheduleItem } from "@/lib/actions/admin";
import { updateMentorSlot, updateScheduleItem } from "@/lib/actions/admin-manage";
import { getHackathonContent } from "@/lib/db/queries/hackathons";
import { listMentorSlots } from "@/lib/db/queries/mentoring";
import { formatDateTime, formatTime, toLocalInputValue, TZ_LABEL } from "@/lib/time";
import { AdminHackathonHeader, DeleteButton, EditRow, loadAdminHackathon } from "../admin-bits";

export const metadata: Metadata = { title: "Program hackathonu" };

function TimeFields({
  prefix,
  start,
  end,
  endLabel = "Koniec",
}: {
  prefix: string;
  start?: Date | null;
  end?: Date | null;
  endLabel?: string;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Field label="Začiatok" name="startsAt" id={`${prefix}-start`}>
        <Input
          id={`${prefix}-start`}
          name="startsAt"
          type="datetime-local"
          defaultValue={toLocalInputValue(start ?? null)}
        />
      </Field>
      <Field label={endLabel} name="endsAt" id={`${prefix}-end`}>
        <Input id={`${prefix}-end`} name="endsAt" type="datetime-local" defaultValue={toLocalInputValue(end ?? null)} />
      </Field>
    </div>
  );
}

export default async function AdminProgramPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const h = await loadAdminHackathon(id);
  const [{ schedule }, slots] = await Promise.all([getHackathonContent(h.id), listMentorSlots(h.id)]);

  return (
    <div className="flex flex-col gap-8">
      <AdminHackathonHeader h={h} current="program" />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="glass">
          <CardHeader>
            <CardTitle>Agenda</CardTitle>
            <CardDescription>
              Časy: {TZ_LABEL}. Agenda sa zobrazí na stránke hackathonu, v lobby a v hube.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {schedule.length === 0 && <p className="text-sm text-muted-foreground">Agenda je zatiaľ prázdna.</p>}
            {schedule.map((s) => (
              <EditRow
                key={s.id}
                summary={
                  <>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {formatDateTime(s.startsAt)}
                      {s.endsAt && `–${formatTime(s.endsAt)}`}
                    </span>{" "}
                    <span className="font-semibold">{s.title}</span>
                  </>
                }
              >
                <ActionForm action={updateScheduleItem}>
                  <input type="hidden" name="hackathonId" value={h.id} />
                  <input type="hidden" name="id" value={s.id} />
                  <Field label="Názov" name="title" id={`title-${s.id}`}>
                    <Input id={`title-${s.id}`} name="title" defaultValue={s.title} />
                  </Field>
                  <Field label="Popis" name="description" id={`description-${s.id}`}>
                    <Input id={`description-${s.id}`} name="description" defaultValue={s.description ?? ""} />
                  </Field>
                  <TimeFields prefix={s.id} start={s.startsAt} end={s.endsAt} />
                  <Field label="Odkaz na stream / meet" name="streamUrl" id={`stream-${s.id}`}>
                    <Input id={`stream-${s.id}`} name="streamUrl" defaultValue={s.streamUrl ?? ""} />
                  </Field>
                </ActionForm>
                <div className="mt-3">
                  <DeleteButton action={deleteScheduleItem} hackathonId={h.id} id={s.id} what={`bod ${s.title}`} />
                </div>
              </EditRow>
            ))}
            <details className="border-t border-border pt-4">
              <summary className="cursor-pointer font-semibold">+ Pridať do agendy</summary>
              <ActionForm
                action={addScheduleItem}
                submitLabel="Pridať do agendy"
                resetOnSuccess
                variant="outline"
                className="mt-4"
              >
                <input type="hidden" name="hackathonId" value={h.id} />
                <Field label="Názov" name="title" id="sched-title">
                  <Input id="sched-title" name="title" />
                </Field>
                <TimeFields prefix="sched" />
                <Field label="Odkaz na stream / meet" name="streamUrl" id="sched-stream">
                  <Input id="sched-stream" name="streamUrl" placeholder="https://…" />
                </Field>
              </ActionForm>
            </details>
          </CardContent>
        </Card>

        <Card className="glass">
          <CardHeader>
            <CardTitle>Mentoring</CardTitle>
            <CardDescription>
              Termíny, ktoré si tímy rezervujú v lobby. Odkaz na hovor uvidí iba tím, ktorý si termín vzal.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {slots.length === 0 && <p className="text-sm text-muted-foreground">Zatiaľ žiadne termíny.</p>}
            {slots.map((s) => (
              <EditRow
                key={s.id}
                summary={
                  <>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {formatDateTime(s.startsAt)}–{formatTime(s.endsAt)}
                    </span>{" "}
                    <span className="font-semibold">{s.mentorName ?? s.mentorEmail}</span>
                    <span className="block text-xs text-muted-foreground">
                      {s.bookedByTeamName ? `Rezervoval tím ${s.bookedByTeamName}` : "Voľný"}
                    </span>
                  </>
                }
              >
                <ActionForm action={updateMentorSlot}>
                  <input type="hidden" name="hackathonId" value={h.id} />
                  <input type="hidden" name="id" value={s.id} />
                  <TimeFields prefix={s.id} start={s.startsAt} end={s.endsAt} />
                  <Field label="Odkaz na hovor" name="meetingUrl" id={`meeting-${s.id}`}>
                    <Input id={`meeting-${s.id}`} name="meetingUrl" defaultValue={s.meetingUrl ?? ""} />
                  </Field>
                  {s.bookedByTeamName && (
                    <p className="text-[13px] text-muted-foreground">
                      Termín má rezervovaný tím {s.bookedByTeamName}. Pri zmene času mu daj vedieť.
                    </p>
                  )}
                </ActionForm>
                <div className="mt-3">
                  <DeleteButton action={deleteMentorSlot} hackathonId={h.id} id={s.id} what="tento termín" />
                </div>
              </EditRow>
            ))}
            <details className="border-t border-border pt-4">
              <summary className="cursor-pointer font-semibold">+ Pridať termín</summary>
              <ActionForm
                action={addMentorSlot}
                submitLabel="Pridať termín"
                resetOnSuccess
                variant="outline"
                className="mt-4"
              >
                <input type="hidden" name="hackathonId" value={h.id} />
                <Field label="E-mail mentora" name="email" id="slot-email" hint="Mentor sa musí aspoň raz prihlásiť.">
                  <Input id="slot-email" name="email" type="email" placeholder="mentor@email.sk" />
                </Field>
                <TimeFields prefix="slot" />
                <Field label="Odkaz na hovor" name="meetingUrl" id="slot-url">
                  <Input id="slot-url" name="meetingUrl" placeholder="https://meet.google.com/…" />
                </Field>
              </ActionForm>
            </details>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
