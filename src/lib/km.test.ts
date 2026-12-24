import { expect, it } from "vitest";
import { km, toKm } from "./km";

it("preračunava dinare u konvertibilne marke, zaokruženo na celu marku", () => {
  expect(toKm(5990)).toBe(99);
  expect(km(6990)).toBe("116 KM");
  expect(km(7500)).toBe("125 KM");
  expect(toKm(0)).toBe(0);
});
