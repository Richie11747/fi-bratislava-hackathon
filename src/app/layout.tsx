import type { Metadata } from "next";
import { connection } from "next/server";
// Fonts ship with the app (Fontsource): the build never downloads them.
import "@fontsource-variable/jetbrains-mono/wght.css";
import { PreviewNotice } from "@/components/layout/preview-notice";
import { BRAND, FI_APPROVED } from "@/lib/brand";
import { DemoGuide } from "@/components/demo/demo-guide";
import { GUIDE_STEPS } from "@/lib/demo/guide";
import { isDemoGuide } from "@/lib/env";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: { default: BRAND.name, template: `%s · ${BRAND.name}` },
  description: BRAND.description,
  ...(FI_APPROVED ? {} : { robots: { index: false, follow: false } }),
  // link previews (Discord, LinkedIn, WhatsApp)
  openGraph: {
    type: "website",
    locale: "sk_SK",
    siteName: BRAND.name,
    title: BRAND.name,
    description: BRAND.description,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: `${BRAND.name}: ${BRAND.tagline}` }],
  },
};

/** Root shell only: each route group brings its own header (site header, hackathon app bar or landing hero). */
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Every page renders per request: its scripts need that request's CSP nonce (src/proxy.ts)
  await connection();
  return (
    <html lang="sk">
      <body>
        {/* First Tab stop: keyboard and screen-reader users jump past the header (WCAG 2.4.1). */}
        <a
          href="#obsah"
          className="sr-only z-50 bg-foreground px-4 py-3 text-sm font-semibold text-background focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Preskočiť na obsah
        </a>
        <PreviewNotice />
        {children}
        {isDemoGuide() && <DemoGuide steps={GUIDE_STEPS} />}
      </body>
    </html>
  );
}
