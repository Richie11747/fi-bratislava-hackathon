import { NextResponse } from "next/server";
import { csvResponse } from "@/lib/csv";
import { getRankingPreview } from "@/lib/db/queries/judging";
import { hackathonForExport } from "../export-access";

/** Current ranking as CSV (organizers only). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const h = await hackathonForExport((await params).id);
  if (h instanceof NextResponse) return h;

  const { criteria, rows } = await getRankingPreview(h.id);
  return csvResponse(
    `vysledky-${h.slug}.csv`,
    ["Poradie", "Tím", "Projekt", "Kategória", ...criteria.map((c) => c.name), "Porotcov", "Spolu (0–100)"],
    rows.map((r) => [
      r.rank,
      r.teamName,
      r.projectTitle,
      r.categoryName,
      ...criteria.map((c) => r.byCriterion[c.id] ?? 0),
      r.judgeCount,
      r.total,
    ]),
  );
}
