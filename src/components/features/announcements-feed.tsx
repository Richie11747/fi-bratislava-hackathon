"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useNow } from "@/components/features/use-now";

type AnnouncementItem = { id: string; body: string; pinned: boolean; createdAt: string };

type Row = { id: string; body: string; pinned: boolean; created_at: string };

const NEW_FOR_MS = 3 * 3600_000;
const dayFmt = new Intl.DateTimeFormat("sk-SK", { timeZone: "Europe/Bratislava", weekday: "short" });
const timeFmt = new Intl.DateTimeFormat("sk-SK", { timeZone: "Europe/Bratislava", hour: "2-digit", minute: "2-digit" });
function when(iso: string) {
  const d = new Date(iso);
  const day = dayFmt.format(d).replace(".", "");
  return `${day.charAt(0).toUpperCase()}${day.slice(1)} ${timeFmt.format(d)}`;
}

/** First line of an announcement acts as its title; the rest is the body. */
function split(body: string) {
  const [first, ...rest] = body.trim().split("\n");
  return { title: first, text: rest.join("\n").trim() };
}

const PinIcon = () => (
  <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className="size-3.5">
    <path d="M15 3l6 6-3 1-4 4 1 5-2 2-4.5-4.5L4 22l-1-1 5.5-4.5L4 12l2-2 5 1 4-4z" />
  </svg>
);

/**
 * Server-rendered list that stays live: new announcements arrive via Supabase Realtime.
 * Pinned ones sit on a lit card; fresh ones (< 3 h) carry a "Nové" tag.
 */
export function AnnouncementsFeed({
  hackathonId,
  initial,
  heading = "Oznamy",
}: {
  hackathonId: string;
  initial: AnnouncementItem[];
  heading?: string;
}) {
  const [items, setItems] = useState(initial);
  const [live, setLive] = useState(false);
  const now = useNow(60_000);
  // fresh server data (router.refresh) replaces what realtime added
  const [shownInitial, setShownInitial] = useState(initial);
  if (initial !== shownInitial) {
    setShownInitial(initial);
    setItems(initial);
  }

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`announcements:${hackathonId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "announcements", filter: `hackathon_id=eq.${hackathonId}` },
        (payload) => {
          const row = payload.new as Row;
          setItems((prev) =>
            prev.some((p) => p.id === row.id)
              ? prev
              : [{ id: row.id, body: row.body, pinned: row.pinned, createdAt: row.created_at }, ...prev],
          );
        },
      )
      .subscribe((status) => setLive(status === "SUBSCRIBED"));
    return () => {
      supabase.removeChannel(channel);
    };
  }, [hackathonId]);

  const sorted = [...items].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt),
  );
  const pinned = sorted.filter((a) => a.pinned);
  const rest = sorted.filter((a) => !a.pinned);

  return (
    <section aria-labelledby="oznamy-title" className="flex flex-col gap-4">
      <div className="flex items-baseline gap-3.5">
        <h2 id="oznamy-title" className="type-display text-[40px] leading-none">
          {heading}
        </h2>
        {live && (
          <span className="inline-flex items-center gap-2 text-[13px] text-muted-foreground tabular-nums">
            <span aria-hidden className="size-2 animate-pulse-dot rounded-full bg-spark" />
            naživo
          </span>
        )}
      </div>

      {sorted.length === 0 && <p className="text-muted-foreground">Zatiaľ žiadne oznamy. Nové sa tu objavia hneď.</p>}

      {pinned.map((a, i) => {
        const { title, text } = split(a.body);
        return (
          <article
            key={a.id}
            className="flex animate-rise flex-col gap-2.5 rounded-2xl px-6 py-5 sunrise"
            style={{ animationDelay: `${i * 0.06}s` }}
          >
            <div className="flex justify-between gap-4">
              <span className="flex items-center gap-2 type-label text-muted-foreground">
                <PinIcon />
                Pripnuté · organizátori
              </span>
              <time dateTime={a.createdAt} className="text-[13px] text-panel-muted tabular-nums">
                {when(a.createdAt)}
              </time>
            </div>
            <p className="text-xl leading-snug font-semibold">{title}</p>
            {text && <p className="text-[15px] whitespace-pre-line text-panel-muted">{text}</p>}
          </article>
        );
      })}

      {rest.length > 0 && (
        <div className="flex flex-col">
          {rest.map((a, i) => {
            const { title, text } = split(a.body);
            const fresh = now !== null && now - new Date(a.createdAt).getTime() < NEW_FOR_MS;
            return (
              <article
                key={a.id}
                className="grid animate-rise grid-cols-[88px_minmax(0,1fr)] gap-4 border-b border-border px-2 py-4 transition-colors hover:bg-muted"
                style={{ animationDelay: `${0.08 + i * 0.06}s` }}
              >
                <time dateTime={a.createdAt} className="pt-[3px] text-[13px] text-muted-foreground tabular-nums">
                  {when(a.createdAt)}
                </time>
                <div className="flex flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2.5 text-[17px] font-semibold">
                    {title}
                    {fresh && (
                      <span className="rounded-full bg-primary px-1.5 py-0.5 text-xs font-semibold text-primary-foreground tabular-nums">
                        Nové
                      </span>
                    )}
                  </span>
                  {text && (
                    <span className="text-[15px] leading-normal whitespace-pre-line text-muted-foreground">{text}</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
