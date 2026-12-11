import { describe, expect, it } from "vitest";
import {
  STORE_CREDIT,
  creditDate,
  creditEarned,
  creditToApply,
  makeCreditCode,
  normalizeCreditCode,
} from "@/lib/store-credit";

describe("store kredit", () => {
  it("vraća 10% od plaćenog za robu, na cele dinare naniže", () => {
    expect(STORE_CREDIT.pct).toBe(10);
    expect(creditEarned(5990, 0, 0)).toBe(599);
    // 2 komada, popust 1.200: kredit od 10.780
    expect(creditEarned(11980, 1200, 0)).toBe(1078);
    // deo plaćen kreditom ne donosi novi kredit
    expect(creditEarned(5990, 0, 599)).toBe(539);
    expect(creditEarned(500, 0, 600)).toBe(0);
  });

  it("u kasi troši najviše onoliko koliko porudžbina košta", () => {
    expect(creditToApply(599, 5990)).toBe(599);
    expect(creditToApply(8000, 5990)).toBe(5990);
    expect(creditToApply(0, 5990)).toBe(0);
  });

  it('piše datum isteka po beogradskom vremenu, za "do …"', () => {
    expect(creditDate("2027-01-10T22:30:00Z")).toBe("10. januara");
    // 23:30 UTC 31. decembra je već 1. januar u Beogradu
    expect(creditDate("2026-12-31T23:30:00Z")).toBe("1. januara");
  });

  it("prepoznaje kod napisan na razne načine", () => {
    expect(normalizeCreditCode("exit-7kq3-m9px")).toBe("EXIT-7KQ3-M9PX");
    expect(normalizeCreditCode(" EXIT 7KQ3 M9PX ")).toBe("EXIT-7KQ3-M9PX");
    expect(normalizeCreditCode("7KQ3M9PX")).toBe("EXIT-7KQ3-M9PX");
    expect(normalizeCreditCode("EXIT-7KQ3")).toBeNull();
  });

  it("pravi kod bez slova i cifara koje se lako pobrkaju", () => {
    let i = 0;
    const code = makeCreditCode((n) => i++ % n);
    expect(normalizeCreditCode(code)).toBe(code);
    expect(code.slice(5)).not.toMatch(/[01OIL]/);
  });
});
