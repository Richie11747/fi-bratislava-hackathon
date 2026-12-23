import { ActionForm } from "@/components/features/action-form";
import { bookMentorSlot, cancelMentorSlot } from "@/lib/actions/mentoring";
import type { MentorSlotRow } from "@/lib/db/queries/mentoring";
import { formatTime, formatWeekdayTime } from "@/lib/time";

const SHOWN_FREE = 5;

function when(s: MentorSlotRow) {
  return `${formatWeekdayTime(s.startsAt)}–${formatTime(s.endsAt)}`;
}

/**
 * Lobby box: the team's booked mentor session (with the call link, visible only to that team)
 * and the next free slots. Teams hold at most one upcoming booking (lib/actions/mentoring.ts).
 */
export function MentoringPanel({
  slots,
  teamId,
  live,
  now = new Date(),
}: {
  slots: MentorSlotRow[];
  teamId: string | null;
  live: boolean;
  now?: Date;
}) {
  const upcoming = slots.filter((s) => s.startsAt > now);
  const mine = teamId ? slots.find((s) => s.bookedByTeamId === teamId && s.endsAt > now) : undefined;
  const free = upcoming.filter((s) => !s.bookedByTeamId);
  const canBook = live && Boolean(teamId) && !mine;

  return (
    <section
      aria-labelledby="mentoring-title"
      className="flex flex-col gap-3.5 rounded-2xl border border-border bg-card p-[22px]"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="mentoring-title" className="type-label text-muted-foreground">
          Mentoring
        </h2>
        {free.length > 0 && <span className="text-xs tabular-nums">{free.length} voľných</span>}
      </div>

      {mine && (
        <div className="flex flex-col gap-1.5 rounded-xl bg-spark-soft p-3.5 text-spark-soft-foreground">
          <span className="text-sm font-semibold">Váš termín</span>
          <span className="font-semibold">{mine.mentorName ?? "Mentor"}</span>
          <span className="text-sm tabular-nums">{when(mine)}</span>
          {mine.meetingUrl && (
            <a
              href={mine.meetingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-fit link-underline text-sm font-semibold"
            >
              Pripojiť sa na hovor ↗
            </a>
          )}
          {mine.startsAt > now && (
            <ActionForm
              action={cancelMentorSlot}
              submitLabel="Zrušiť rezerváciu"
              variant="ghost"
              size="sm"
              confirm="Zrušiť rezerváciu mentoringu?"
            >
              <input type="hidden" name="slotId" value={mine.id} />
            </ActionForm>
          )}
        </div>
      )}

      {slots.length === 0 ? (
        <p className="text-[15px] text-muted-foreground">Organizátori zatiaľ nepridali termíny mentorov.</p>
      ) : free.length === 0 ? (
        !mine && <p className="text-[15px] text-muted-foreground">Všetky termíny sú obsadené.</p>
      ) : (
        <>
          {!teamId && <p className="text-sm text-muted-foreground">Mentoring si rezervuje tím. Najprv si nájdi tím.</p>}
          {teamId && mine && (
            <p className="text-sm text-muted-foreground">Ďalší termín si môžete vziať po tom vašom.</p>
          )}
          <ul className="flex flex-col">
            {free.slice(0, SHOWN_FREE).map((s) => (
              <li
                key={s.id}
                className="flex items-center justify-between gap-3 border-t border-border py-2.5 first:border-t-0"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-semibold">{s.mentorName ?? "Mentor"}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">{when(s)}</span>
                </span>
                {canBook && (
                  <ActionForm
                    action={bookMentorSlot}
                    submitLabel="Rezervovať"
                    size="sm"
                    variant="outline"
                    className="shrink-0"
                  >
                    <input type="hidden" name="slotId" value={s.id} />
                  </ActionForm>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
