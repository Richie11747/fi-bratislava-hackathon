import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/actions/context";
import { listPublicHackathons } from "@/lib/db/queries/hackathons";
import { isDatabaseConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";

const PAGES = [
  "/",
  "/ako-to-funguje",
  "/porota",
  "/faq",
  "/kontakt",
  "/sutazne-podmienky",
  "/podmienky-pouzivania",
  "/ochrana-udajov",
  "/kodex-spravania",
  "/cookies",
];

/** Public pages only; team and participant pages stay out on purpose. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const hackathons = isDatabaseConfigured() ? (await listPublicHackathons()).filter((h) => h.kind === "main") : [];
  return [
    ...PAGES.map((path) => ({ url: absoluteUrl(path) })),
    ...hackathons.map((h) => ({ url: absoluteUrl(`/hackathons/${h.slug}`), lastModified: h.updatedAt })),
  ];
}
