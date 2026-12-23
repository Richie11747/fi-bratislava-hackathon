"use client";

/** Last-resort error screen when the root layout itself fails. Must render its own <html>. Plain styles on purpose. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="sk">
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          padding: "4rem 1.5rem",
          background: "#000",
          color: "#f4f7f1",
          maxWidth: 640,
          margin: "0 auto",
        }}
      >
        <h1 style={{ fontSize: 36, margin: "0 0 1rem" }}>Niečo sa pokazilo.</h1>
        <p style={{ color: "#a1a1a6", fontSize: 18 }}>Skús stránku načítať znova.</p>
        <button
          onClick={reset}
          style={{
            marginTop: 24,
            padding: "12px 20px",
            fontWeight: 600,
            background: "#f4f7f1",
            color: "#000",
            borderRadius: 999,
            border: 0,
            cursor: "pointer",
          }}
        >
          Skúsiť znova
        </button>
      </body>
    </html>
  );
}
