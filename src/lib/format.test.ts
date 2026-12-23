import { expect, it } from "vitest";
import { counted, dayWord } from "./format";

it("uses the right Slovak word form", () => {
  expect([0, 1, 2, 4, 5, 21].map((n) => counted(n, "tím", "tímy", "tímov"))).toEqual([
    "0 tímov",
    "1 tím",
    "2 tímy",
    "4 tímy",
    "5 tímov",
    "21 tímov",
  ]);
  expect([0, 1, 3, 12].map(dayWord)).toEqual(["dní", "deň", "dni", "dní"]);
});
