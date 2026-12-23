import { NextResponse } from "next/server";

type Cell = string | number | null | undefined;

/**
 * CSV that opens correctly in Excel with Slovak regional settings: semicolons, decimal commas, BOM.
 * Every cell is quoted and spreadsheet formulas (=, +, -, @, tab or CR at the start) are neutralized.
 */
export function toCsv(header: string[], rows: Cell[][]): string {
  const cell = (v: Cell) => {
    const s = typeof v === "number" ? (Number.isInteger(v) ? String(v) : v.toFixed(2).replace(".", ",")) : (v ?? "");
    return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
  };
  return "﻿" + [header, ...rows].map((r) => r.map(cell).join(";")).join("\r\n");
}

export function csvResponse(filename: string, header: string[], rows: Cell[][]) {
  return new NextResponse(toCsv(header, rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
