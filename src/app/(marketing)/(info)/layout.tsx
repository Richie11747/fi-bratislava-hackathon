import { InfoNav, NextInfoPage } from "@/components/marketing/info-nav";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

/** Shared frame of the info pages: site header, section tabs, content, link to the next page, footer. */
export default function InfoLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <InfoNav />
      <main id="obsah" tabIndex={-1} className="outline-none">
        {children}
        <NextInfoPage />
      </main>
      <SiteFooter />
    </>
  );
}
