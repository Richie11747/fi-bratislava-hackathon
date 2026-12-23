"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useFieldAria } from "@/components/features/action-form";
import { fieldClass } from "@/components/ui/input";
import { prepareDeckUpload } from "@/lib/actions/submissions";
import { cn } from "@/lib/utils";

const MAX_DECK = 20 * 1024 * 1024;

/** Textarea with a live "38 / 500" counter under it. */
export function CountedTextarea({
  name,
  max,
  defaultValue,
  rows = 4,
  disabled,
}: {
  name: string;
  max: number;
  defaultValue?: string;
  rows?: number;
  disabled?: boolean;
}) {
  const aria = useFieldAria();
  const [len, setLen] = useState(defaultValue?.length ?? 0);
  return (
    <div className="flex flex-col gap-1.5">
      <textarea
        id={name}
        name={name}
        rows={rows}
        maxLength={max}
        defaultValue={defaultValue}
        disabled={disabled}
        onChange={(e) => setLen(e.target.value.length)}
        className={cn(fieldClass, "min-h-[76px] resize-y py-3 leading-relaxed")}
        {...aria}
      />
      <span
        aria-live="polite"
        className={cn("self-end text-xs tabular-nums", len >= max ? "text-destructive" : "text-muted-foreground")}
      >
        {len} / {max}
      </span>
    </div>
  );
}

class UploadError extends Error {}

/** Asks the server for a one-time link and sends the PDF to it; returns the stored path. */
async function sendToStorage(file: File, teamId: string): Promise<string> {
  const { upload, message } = await prepareDeckUpload(teamId);
  if (!upload) throw new UploadError(message ?? "Nahrávanie zlyhalo. Skús to znova.");
  const { createClient } = await import("@/lib/supabase/client"); // loaded only when somebody uploads
  const { error } = await createClient()
    .storage.from(upload.bucket)
    .uploadToSignedUrl(upload.path, upload.token, file, { contentType: "application/pdf" });
  if (error) throw error;
  return upload.path;
}

/**
 * Pitch deck picker: dashed drop zone, then a file row with a "cancel" button.
 * With `uploadForTeam` the PDF goes straight to storage as soon as it is picked and the form carries only its path;
 * without it (demo mode) the file travels with the form. Type and size are checked here and again on the server.
 */
export function DeckDropzone({
  name,
  disabled,
  currentUrl,
  uploadForTeam,
}: {
  name: string;
  disabled?: boolean;
  currentUrl?: string | null;
  uploadForTeam?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const pathInput = useRef<HTMLInputElement>(null);
  const [uploadedPath, setUploadedPath] = useState("");
  /** Counts picks, so a slow upload of a file that was replaced or cancelled is ignored. */
  const pick = useRef(0);
  const [uploading, setUploading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);

  // The checklist reads the path from the form, so it hears about it only once it is there.
  useEffect(() => {
    pathInput.current?.dispatchEvent(new Event("input", { bubbles: true }));
  }, [uploadedPath]);

  // Saving now would store the project without the deck that is still on its way.
  useEffect(() => {
    const form = input.current?.form;
    if (!uploading || !form) return;
    function wait(e: Event) {
      e.preventDefault();
      e.stopPropagation();
      setError("Počkaj, kým sa pitch deck nahrá, a potom to skús znova.");
    }
    form.addEventListener("submit", wait, { capture: true });
    return () => form.removeEventListener("submit", wait, { capture: true });
  }, [uploading]);

  function clear() {
    pick.current++;
    setFile(null);
    setUploading(false);
    setUploadedPath("");
    if (input.current) input.current.value = "";
    if (!uploadForTeam) announce();
  }
  /** Files set from code fire no event; the checklist (submission-checklist.tsx) listens for one. */
  function announce() {
    (pathInput.current ?? input.current)?.dispatchEvent(new Event("input", { bubbles: true }));
  }
  async function upload(f: File, teamId: string) {
    const mine = ++pick.current;
    setUploading(true);
    setUploadedPath("");
    const path = await sendToStorage(f, teamId).catch((err: unknown) => {
      if (mine === pick.current) {
        clear();
        setError(err instanceof UploadError ? err.message : "Nahrávanie zlyhalo. Skús to znova.");
      }
      return null;
    });
    if (!path || mine !== pick.current) return;
    setUploading(false);
    setError(null);
    setUploadedPath(path);
  }
  function accept(f: File | undefined | null) {
    setError(null);
    if (!f) return;
    if (f.type !== "application/pdf") {
      setError("Nahraj súbor vo formáte PDF.");
      return clear();
    }
    if (f.size > MAX_DECK) {
      setError("Súbor je väčší ako 20 MB.");
      return clear();
    }
    setFile(f);
    if (uploadForTeam) void upload(f, uploadForTeam);
  }

  // On a slow connection a file can be picked before this code runs: take it over.
  const acceptEarlyPick = useEffectEvent(() => accept(input.current?.files?.[0]));
  useEffect(() => acceptEarlyPick(), []);

  return (
    <div className="flex flex-col gap-2">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const f = e.dataTransfer.files?.[0];
          if (f && input.current) {
            const dt = new DataTransfer();
            dt.items.add(f);
            input.current.files = dt.files;
            announce();
          }
          accept(f);
        }}
        className={cn(
          "relative flex min-h-[60px] cursor-pointer items-center justify-center gap-3 rounded-2xl border border-dashed bg-card px-4 py-3 text-center text-[15px] text-muted-foreground transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-ring",
          over ? "border-spark bg-spark-soft" : "border-input",
          disabled && "pointer-events-none opacity-60",
        )}
      >
        <input
          ref={input}
          id={name}
          name={uploadForTeam ? undefined : name}
          type="file"
          accept="application/pdf"
          disabled={disabled}
          onChange={(e) => accept(e.target.files?.[0])}
          className="absolute size-px opacity-0"
        />
        {uploadForTeam && <input ref={pathInput} type="hidden" name={name} value={uploadedPath} />}
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="size-5 shrink-0"
        >
          <path d="M12 16V4M6 10l6-6 6 6M4 20h16" />
        </svg>
        <span>
          Pretiahni PDF sem alebo <u className="font-semibold text-foreground">vyber súbor</u> · max 20 MB
        </span>
      </label>

      {file && (
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 rounded-xl border border-border bg-card px-3.5 py-2.5">
          <span className="bg-secondary px-1.5 py-1 text-xs font-semibold text-secondary-foreground tabular-nums">
            PDF
          </span>
          <div className="flex flex-col gap-1.5">
            <span className="flex justify-between gap-3 text-sm font-semibold">
              <span className="truncate">{file.name}</span>
              <span role="status" className="shrink-0 text-xs font-normal text-muted-foreground tabular-nums">
                {(file.size / 1024 / 1024).toFixed(1)} MB ·{" "}
                {uploading ? "nahrávam…" : uploadForTeam ? "nahraté, ešte ulož projekt" : "nahrá sa pri uložení"}
              </span>
            </span>
            <span aria-hidden className={cn("h-1 w-full rounded-full bg-spark", uploading && "animate-pulse")} />
          </div>
          <button
            type="button"
            onClick={clear}
            aria-label="Zrušiť vybraný súbor"
            className="flex size-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
          >
            <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="size-4">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
      )}
      {!file && currentUrl && (
        <a
          href={currentUrl}
          target="_blank"
          rel="noreferrer"
          className="text-sm font-semibold underline underline-offset-4"
        >
          Aktuálny pitch deck (PDF)
        </a>
      )}
      {error && (
        <p role="alert" className="text-[13px] font-semibold text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
