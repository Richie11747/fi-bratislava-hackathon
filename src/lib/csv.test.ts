import { describe, expect, it } from "vitest";
import { toCsv } from "./csv";

describe("toCsv", () => {
  it("quotes cells, uses semicolons and decimal commas, starts with a BOM", () => {
    const out = toCsv(
      ["Tím", "Skóre"],
      [
        ["Paprika; AI", 81.5],
        ['Say "hi"', 3],
      ],
    );
    expect(out.startsWith("﻿")).toBe(true);
    expect(out.slice(1).split("\r\n")).toEqual(['"Tím";"Skóre"', '"Paprika; AI";"81,50"', '"Say ""hi""";"3"']);
  });

  it("neutralizes spreadsheet formulas and empty values", () => {
    expect(toCsv(["a", "b"], [["=HYPERLINK(1)", null]]).split("\r\n")[1]).toBe(`"'=HYPERLINK(1)";""`);
    expect(toCsv(["a"], [["\t=1+1"]]).split("\r\n")[1]).toBe(`"'\t=1+1"`);
  });
});
