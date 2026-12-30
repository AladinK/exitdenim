import { describe, expect, it } from "vitest";
import {
  EMPTY_JEANS,
  JEANS_STEPS,
  REQUIRED,
  complete,
  confirmJeans,
  doubt,
  outOfRange,
} from "./jeans-measure";
import { cleanProfile } from "./profile";
import { FIT_INPUT } from "./types";

// Brojevi su izmišljeni (sredina dozvoljenog raspona), nisu mere nijednog para.
const START = { waist: 44, thigh: 32, inseam: 82, hip: 53 };

describe("merenje farmerki na stolu", () => {
  it("uputstva su vlasnikove rečenice, od reči do reči", () => {
    expect(JEANS_STEPS.slice(0, 3).map((s) => s.how)).toEqual([
      "Zakopčaj farmerke, položi ih na ravnu površinu i izmeri pojas od jednog do drugog kraja bez rastezanja.",
      "Izmeri širinu nogavice 2 cm ispod prepona.",
      "Izmeri unutrašnji šav od prepona do kraja nogavice.",
    ]);
  });

  it("mera je potpuna tek sa sve tri obavezne; kukovi mogu da izostanu", () => {
    expect(REQUIRED).toEqual(["waist", "thigh", "inseam"]);
    expect(complete(EMPTY_JEANS)).toBeNull();
    for (const part of REQUIRED) expect(complete({ ...START, [part]: null })).toBeNull();
    expect(complete({ ...START, hip: null })).toEqual({ ...START, hip: null });
  });

  it("ono što prozor sačuva, profil prihvata bez izmene, i sa pola centimetra", () => {
    const ref = complete({ waist: 44.5, thigh: 31.5, inseam: 80, hip: 52.5 });
    expect(cleanProfile({ ref }).ref).toEqual(ref);
    for (const s of JEANS_STEPS)
      for (const v of [s.limits.min, s.limits.max, s.limits.start])
        expect(cleanProfile({ ref: { ...START, [s.part]: v } }).ref?.[s.part]).toBe(v);
  });

  it("ceo obim umesto širine: kaže šta je pomešano i ništa ne deli ni množi", () => {
    for (const typed of [88, 95, 110]) {
      const text = outOfRange("waist", typed);
      expect(text).toContain("Ovo je širina na stolu, ne obim oko tela.");
      expect(text.match(/\d+/g)).toEqual([
        String(FIT_INPUT.refWaist.min),
        String(FIT_INPUT.refWaist.max),
      ]);
    }
    expect(outOfRange("thigh", 60)).toMatch(/ne obim oko noge/);
    expect(outOfRange("hip", 104)).toMatch(/ne obim oko tela/);
    expect(outOfRange("inseam", 108)).toMatch(/ne od pojasa/);
    expect(outOfRange("inseam", 40)).toMatch(/do samog kraja/);
    expect(outOfRange("waist", 32)).toMatch(/ne broj sa etikete/);
  });

  it("mera u granicama, a ne slaže se sa ostalima: upozori", () => {
    expect(doubt("waist", { ...EMPTY_JEANS, waist: 34 })).toMatch(/etikete/);
    expect(doubt("thigh", { ...EMPTY_JEANS, waist: 40, thigh: 41 })).toMatch(/samo jednu/);
    expect(doubt("thigh", { ...EMPTY_JEANS, waist: 50, thigh: 23 })).toMatch(/ispod prepona/);
    expect(doubt("hip", { ...START, hip: 43 })).toMatch(/najširem/);
  });

  it("uobičajene mere, i dok nisu sve unete, prolaze bez upozorenja", () => {
    for (const s of JEANS_STEPS) {
      expect(doubt(s.part, START)).toBeNull();
      expect(doubt(s.part, EMPTY_JEANS)).toBeNull();
    }
    expect(doubt("thigh", { ...EMPTY_JEANS, thigh: 32 })).toBeNull();
  });

  it("potvrda piše sa našim zarezom", () => {
    expect(confirmJeans(44.5)).toBe("Izmerio sam tačno 44,5 cm");
  });
});
