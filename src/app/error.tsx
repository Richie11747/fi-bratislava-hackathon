"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/** Unexpected server/render error inside the root layout. The digest lets us match it in server logs. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main
      id="obsah"
      className="mx-auto flex min-h-[70dvh] w-full max-w-3xl flex-col items-start justify-center gap-6 px-4 py-16"
    >
      <p className="type-label text-muted-foreground">Chyba</p>
      <h1 className="type-display text-[clamp(2.25rem,6vw,4rem)] leading-[0.95]">Niečo sa pokazilo.</h1>
      <p className="max-w-xl text-lg text-muted-foreground">
        Tvoje dáta sú v poriadku. Skús stránku načítať znova. Ak to nepomôže, napíš organizátorom
        {error.digest ? (
          <>
            {" "}
            a pošli im kód <code className="font-mono text-sm">{error.digest}</code>
          </>
        ) : null}
        .
      </p>
      <div className="flex flex-wrap gap-3">
        <Button onClick={reset}>Skúsiť znova</Button>
        <Button asChild variant="outline">
          <Link href="/">Domov</Link>
        </Button>
      </div>
    </main>
  );
}
