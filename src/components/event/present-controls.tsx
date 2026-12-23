"use client";

import { useEffect, useState } from "react";

/** Full-screen toggle for the projector view; F toggles too. Hidden once full screen (cursor-free stage). */
export function PresentControls() {
  const [full, setFull] = useState(false);
  useEffect(() => {
    const sync = () => setFull(Boolean(document.fullscreenElement));
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "f" && !e.metaKey && !e.ctrlKey && !e.altKey) toggle();
    };
    document.addEventListener("fullscreenchange", sync);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  if (full) return null;
  return (
    <button
      type="button"
      onClick={toggle}
      className="rounded-full border border-input px-3 py-1.5 text-xs font-semibold tabular-nums hover:bg-foreground hover:text-background"
    >
      Celá obrazovka (F)
    </button>
  );
}

function toggle() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen?.().catch(() => {});
}
