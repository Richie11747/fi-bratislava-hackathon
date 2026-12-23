"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { EmptyNote } from "@/components/event/empty-note";
import { useNow } from "@/components/features/use-now";
import { agendaEnd, buildIcs, type CalendarItem } from "@/lib/hackathon/event-filters";
import { APP_TZ, dayKey, formatTime, TZ_LABEL } from "@/lib/time";
import { cn } from "@/lib/utils";

type ProgramItem = {
  id: string;
  title: string;
  description: string | null;
  startsAt: string;
  endsAt: string | null;
  streamUrl: string | null;
};

const dayLabel = (d: Date) => {
  const s = new Intl.DateTimeFormat("sk-SK", {
    timeZone: APP_TZ,
    weekday: "long",
    day: "numeric",
    month: "numeric",
  }).format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
};

function download(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Agenda by day with a live "Teraz" row and progress (computed in the browser every 15 s, no reload),
 * a jump to the current block and .ics export of one item or the whole programme.
 */
export function ProgramList({
  items: raw,
  eventTitle,
  slug,
}: {
  items: ProgramItem[];
  eventTitle: string;
  slug: string;
}) {
  const now = useNow(15_000);
  const items = useMemo(
    () =>
      raw.map((i) => ({
        ...i,
        start: new Date(i.startsAt),
        end: i.endsAt ? new Date(i.endsAt) : null,
      })),
    [raw],
  );
  const ends = useMemo(() => {
    const plain = items.map((x) => ({ startsAt: x.start, endsAt: x.end }));
    return plain.map((_, i) => agendaEnd(plain, i));
  }, [items]);
  const days = useMemo(() => [...new Set(items.map((i) => dayKey(i.start)))], [items]);

  const currentIdx =
    now === null ? -1 : items.findIndex((it, i) => now >= it.start.getTime() && now < ends[i].getTime());
  const today = now === null ? null : dayKey(new Date(now));
  const [day, setDay] = useState<string | null>(null);
  const activeDay =
    day ?? (currentIdx >= 0 ? dayKey(items[currentIdx].start) : today && days.includes(today) ? today : days[0]);
  const currentRef = useRef<HTMLLIElement>(null);
  const scrolled = useRef(false);

  useEffect(() => {
    if (scrolled.current || currentIdx < 0 || !currentRef.current) return;
    scrolled.current = true;
    currentRef.current.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [currentIdx]);

  const toCal = (i: number): CalendarItem => ({
    id: items[i].id,
    title: `${items[i].title} · ${eventTitle}`,
    description: items[i].description,
    startsAt: items[i].start,
    endsAt: ends[i],
    url: items[i].streamUrl,
  });

  if (items.length === 0) return <EmptyNote>Program ešte organizátori pripravujú.</EmptyNote>;

  const activeFirst = items.find((i) => dayKey(i.start) === activeDay) ?? items[0];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {days.length > 1 ? (
          <div role="tablist" aria-label="Dni" className="flex flex-wrap gap-2">
            {days.map((d) => {
              const first = items.find((i) => dayKey(i.start) === d)!;
              const on = d === activeDay;
              return (
                <button
                  key={d}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-controls="program-day"
                  onClick={() => setDay(d)}
                  className={cn(
                    "rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors",
                    on ? "border-foreground bg-foreground text-background" : "border-input hover:border-foreground",
                  )}
                >
                  {dayLabel(first.start)}
                  {d === today && <span className="ml-1.5 text-[10px] tabular-nums">· dnes</span>}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="type-label text-muted-foreground">{dayLabel(items[0].start)}</p>
        )}
        <div className="flex flex-wrap gap-2">
          {currentIdx >= 0 && (
            <button
              type="button"
              onClick={() => {
                setDay(dayKey(items[currentIdx].start));
                window.setTimeout(
                  () =>
                    currentRef.current?.scrollIntoView({
                      block: "center",
                      behavior: "smooth",
                    }),
                  50,
                );
              }}
              className="rounded-full bg-foreground px-3.5 py-2 text-sm font-semibold text-background hover:bg-accent"
            >
              Skočiť na práve teraz
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              download(
                `${slug}-program.ics`,
                buildIcs(
                  eventTitle,
                  items.map((_, i) => toCal(i)),
                ),
              )
            }
            className="rounded-full border border-input px-3.5 py-2 text-sm font-semibold transition-colors hover:bg-foreground hover:text-background"
          >
            Celý program do kalendára (.ics)
          </button>
        </div>
        <p className="w-full type-label text-muted-foreground">Časy: {TZ_LABEL}</p>
      </div>

      <div id="program-day" role={days.length > 1 ? "tabpanel" : undefined} aria-label={dayLabel(activeFirst.start)}>
        <ol className="border-t border-border">
          {items.map((it, i) => {
            if (dayKey(it.start) !== activeDay) return null;
            const start = it.start.getTime();
            const end = ends[i].getTime();
            const state = now === null ? "todo" : now >= end ? "done" : now >= start ? "now" : "todo";
            const pct = state === "now" && now !== null ? Math.round(((now - start) / (end - start)) * 100) : 0;
            const minsLeft = state === "now" && now !== null ? Math.ceil((end - now) / 60_000) : 0;
            return (
              <li
                key={it.id}
                ref={i === currentIdx ? currentRef : undefined}
                aria-current={state === "now" ? "time" : undefined}
                className={cn(
                  "grid scroll-mt-24 gap-x-5 gap-y-2 border-b border-border px-1 py-5 sm:grid-cols-[110px_minmax(0,1fr)_auto]",
                  state === "now" && "now-glow px-4",
                  // muted color, not opacity: opacity drops the muted text below AA contrast
                  state === "done" && "text-muted-foreground",
                )}
              >
                <div className="flex flex-col text-sm leading-6 tabular-nums">
                  <span className="font-semibold">{state === "now" ? "Teraz" : formatTime(it.start)}</span>
                  <span className={"text-muted-foreground"}>
                    {state === "now" ? `ešte ${minsLeft} min` : `do ${formatTime(ends[i])}`}
                  </span>
                  {state === "done" && <span className="text-xs">✓ skončilo</span>}
                </div>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <p className="text-lg leading-snug font-semibold">{it.title}</p>
                  {it.description && (
                    <p className={cn("leading-relaxed", state !== "now" && "text-muted-foreground")}>
                      {it.description}
                    </p>
                  )}
                  {state === "now" && (
                    <span
                      role="progressbar"
                      aria-label="Priebeh bloku"
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="relative mt-1 block h-1.5 w-full max-w-md overflow-hidden rounded-full bg-panel-line"
                    >
                      <span className="absolute inset-y-0 left-0 bg-spark" style={{ width: `${pct}%` }} />
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-start gap-2 sm:flex-col sm:items-end">
                  {it.streamUrl && state !== "done" && (
                    <a
                      href={it.streamUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={cn(
                        "rounded-full px-3 py-1.5 text-sm font-semibold",
                        state === "now" ? "bg-foreground text-background" : "border border-input",
                      )}
                    >
                      {state === "now" ? "Pripojiť sa naživo" : "Odkaz na stream"}
                    </a>
                  )}
                  {state !== "done" && (
                    <button
                      type="button"
                      onClick={() => download(`${slug}-${i + 1}.ics`, buildIcs(eventTitle, [toCal(i)]))}
                      className="text-sm font-semibold underline underline-offset-4 hover:no-underline"
                      aria-label={`Pridať do kalendára: ${it.title}`}
                    >
                      + do kalendára
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
