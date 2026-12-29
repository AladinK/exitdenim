import { describe, it, expect } from "vitest";
import { recommendSize, sizeIndexFor, sizeLimit } from "./size-calc";

describe("recommendSize", () => {
  it("180–185 cm, 94 kg, uže → 34", () => {
    expect(recommendSize(180, 94, "usko")).toBe("34");
    expect(recommendSize(185, 94, "usko")).toBe("34");
  });
  it("180–185 cm, 94 kg, komotnije → 36", () => {
    expect(recommendSize(182, 94, "komotno")).toBe("36");
  });
  it("„komotnije“ nikad nije manji broj ni više od jednog koraka veći; visina ide postepeno", () => {
    for (let h = 150; h <= 210; h += 1)
      for (let w = 50; w <= 140; w += 1) {
        const usko = sizeIndexFor(h, w);
        const komotno = sizeIndexFor(h, w, "komotno");
        expect(komotno - usko).toBeGreaterThanOrEqual(0);
        expect(komotno - usko).toBeLessThanOrEqual(1);
        const taller = sizeIndexFor(h + 1, w, "komotno");
        expect(komotno - taller).toBeGreaterThanOrEqual(0);
        expect(komotno - taller).toBeLessThanOrEqual(1);
      }
  });
  it("ko tek ulazi u svoj broj ne dobija broj više", () => {
    expect(recommendSize(182, 88, "komotno")).toBe("34");
    expect(recommendSize(182, 98, "komotno")).toBe("36");
  });
  it("mere van naših brojeva: kupcu se to kaže pre porudžbine", () => {
    expect(sizeLimit(180, 130)).toBe("najveci");
    expect(sizeLimit(190, 56)).toBe("najmanji");
    expect(sizeLimit(180, 94)).toBeNull();
    expect(sizeLimit(182, 110)).toBeNull();
  });
  it("skips sizes that are out of stock to the next larger", () => {
    expect(recommendSize(182, 94, "usko", ["33", "36"])).toBe("36");
  });
});
