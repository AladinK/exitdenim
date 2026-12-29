import { describe, expect, it } from "vitest";
import {
  advise,
  sizePair,
  evaluate,
  inStockFrom,
  rankFits,
  type FitBody,
  type FitModel,
  type Pattern,
  type PatternSize,
} from "./fit-engine.server";
import { inseamsByFit, parseFitModel } from "./fit-model.server";
import { allow } from "./rate-limit.server";
import { adviseSize } from "./fit-advisor";
import { SIZE_STEPS } from "./size-calc";

// Izmišljene, pravilne mere (nisu vlasnikove): testovi ne smeju da sadrže pravi šablon.
function synth(
  shift: Partial<Record<"w" | "t" | "k" | "fr", number>> & { in?: number },
  length: Pattern["length"] = "full",
  easeOffset = 0,
): Pattern {
  const sizes: Record<string, PatternSize> = {};
  SIZE_STEPS.forEach((s, i) => {
    const w = Number(s) * 1.27 + (shift.w ?? 0);
    sizes[s] = {
      w,
      h: w + 9,
      t: w * 0.73 + (shift.t ?? 0),
      k: 20 + i * 0.5 + (shift.k ?? 0),
      hem: 18,
      fr: 20 + i * 0.4 + (shift.fr ?? 0),
      br: 35 + i * 0.5,
      in: shift.in ?? 85,
    };
  });
  return { sizes, easeOffset, length };
}

const model: FitModel = {
  version: 1,
  patterns: {
    "Regular Slim": synth({}),
    Slim: synth({ w: -1.2, k: -2.5 }, "full", -1),
    Relaxed: synth({ t: 1.5, k: 1, fr: 3 }),
    Cropped: synth({ in: 72, k: -2.5 }, "cropped", -1),
  },
  params: {
    reference: "Regular Slim",
    stretch: 1,
    ease: { usko: 3, komotno: 6 },
    hipRatio: { ravan: 0.85, prosecan: 0.88, izrazen: 0.95 },
    hipThighs: { uze: -1, prosecne: 0, jace: 2.5 },
    thighRatio: { uze: 0.55, prosecne: 0.6, jace: 0.64 },
    kneeRatio: { uze: 0.36, prosecne: 0.38, jace: 0.42 },
    legRatio: 0.46,
    waistZone: { snug: 3, loose: 6 },
    seatZone: { tight: 1, snug: 4, comfy: 10 },
    thighZone: { tight: -0.5, snug: 2, comfy: 8 },
    kneeZone: { tight: -0.5, snug: 2.5, comfy: 7 },
    lengthZone: { short: 2.5, ok: 1, long: 3.5 },
    croppedZone: { min: -14, max: -3 },
    riseWeight: 0.8,
    slimPenalty: 1,
  },
};

const FITS = ["Regular Slim", "Slim", "Relaxed", "Cropped"];
const body = (over: Partial<FitBody> = {}): FitBody => ({
  height: 180,
  weight: 82,
  waistCm: null,
  tummy: "prosecan",
  thighs: "prosecne",
  pref: "usko",
  ...over,
});

const grid: FitBody[] = [];
for (let height = 150; height <= 210; height += 6)
  for (let weight = 50; weight <= 140; weight += 3)
    for (const tummy of ["ravan", "prosecan", "izrazen"] as const)
      for (const pref of ["usko", "komotno"] as const)
        grid.push(body({ height, weight, tummy, pref }));

describe("savetnik po merama kroja", () => {
  it("referentni kroj daje tačno vlasnikov broj po visini i težini", () => {
    for (const b of grid) {
      expect(evaluate(model, b, "Regular Slim")?.ideal).toBe(adviseSize(b).ideal);
    }
  });

  it("uži kroj nikad ne daje manji broj od uobičajenog", () => {
    for (const b of grid) {
      const usual = Number(evaluate(model, b, "Regular Slim")!.ideal);
      for (const fit of ["Slim", "Cropped", "Relaxed"]) {
        expect(Number(evaluate(model, b, fit)!.ideal)).toBeGreaterThanOrEqual(usual);
      }
    }
  });

  it("kad je kroj uži u struku, savetuje broj veći i kaže uobičajeni", () => {
    const b = body({ waistCm: 79 });
    expect(evaluate(model, b, "Regular Slim")!.ideal).toBe("32");
    expect(evaluate(model, b, "Slim")!.ideal).toBe("33");
    const out = advise(model, { ...b, fit: "Slim", sizes: [...SIZE_STEPS], fits: FITS });
    expect(out.ok && out.size).toMatchObject({ ideal: "33", pick: "33", usual: "32", by: "struk" });
  });

  it("po obimu struka; „komotnije“ daje veći broj", () => {
    const usko = Number(evaluate(model, body({ waistCm: 79 }), "Regular Slim")!.ideal);
    const komotno = Number(
      evaluate(model, body({ waistCm: 79, pref: "komotno" }), "Regular Slim")!.ideal,
    );
    expect(komotno).toBeGreaterThan(usko);
  });

  it("jače noge podižu broj kad je kroj uzak u butini, ostali ostaju na broju po struku", () => {
    const withThigh: FitModel = {
      ...model,
      params: { ...model.params, thighEase: { usko: 0, komotno: 3 } },
    };
    let bigger = 0;
    for (const b of grid) {
      const usual = Number(evaluate(withThigh, b, "Cropped")!.ideal);
      const strong = Number(evaluate(withThigh, { ...b, thighs: "jace" }, "Cropped")!.ideal);
      expect(strong).toBeGreaterThanOrEqual(usual);
      if (strong > usual) bigger += 1;
    }
    expect(bigger).toBeGreaterThan(0);
  });

  it("oba broja odjednom: komotniji nikad manji od užeg, isti kao zaseban savet", () => {
    const withThigh: FitModel = {
      ...model,
      params: { ...model.params, thighEase: { usko: 0, komotno: 3 } },
    };
    const reasons = new Set<string>();
    for (const b of grid.slice(0, 600)) {
      const strong = { ...b, thighs: "jace" as const };
      for (const fit of FITS) {
        const pair = sizePair(withThigh, strong, fit)!;
        expect(Number(pair.komotno)).toBeGreaterThanOrEqual(Number(pair.usko));
        expect(pair[b.pref]).toBe(evaluate(withThigh, strong, fit)!.ideal);
        reasons.add(pair.by);
      }
    }
    expect([...reasons].sort()).toEqual(["butina", "struk"]);
    expect(sizePair(model, body(), "Bootcut")).toBeNull();
  });

  it("dužina: kraći kroj za niže, pune dužine za više", () => {
    expect(evaluate(model, body({ height: 165 }), "Cropped")!.length).toBe("cropped-taman");
    expect(evaluate(model, body({ height: 165 }), "Regular Slim")!.length).toBe("duze");
    expect(evaluate(model, body({ height: 190 }), "Regular Slim")!.length).toBe("taman");
    expect(evaluate(model, body({ height: 190 }), "Cropped")!.length).toBe("cropped-kratko");
  });

  it("dužina upisana za model ima prednost nad krojem i šablonom", () => {
    const b = body({ height: 190 });
    const input = { ...b, fit: "Regular Slim", sizes: [...SIZE_STEPS], fits: FITS };
    const plain = advise(model, input);
    const catalog = advise(model, input, { "Regular Slim": { "32": 95 } });
    const own = advise(model, { ...input, inseam: { "32": 87 } }, { "Regular Slim": { "32": 95 } });
    expect(plain.ok && plain.lengthClass).toBe("taman");
    expect(catalog.ok && catalog.lengthClass).toBe("duze");
    expect(own.ok && own.lengthClass).toBe("taman");
  });

  it("jače butine: uzak kroj ne preporučuje, predlaže udobniji", () => {
    const b = body({ thighs: "jace" });
    const ranked = rankFits(model, b, FITS);
    expect(ranked[ranked.length - 1].fit).not.toBe("Relaxed");
    const out = advise(model, { ...b, fit: "Slim", sizes: [...SIZE_STEPS], fits: FITS });
    expect(out.ok && out.verdict.tone).toBe("other");
    expect(out.ok && out.verdict.suggest).not.toBe("Slim");
    // „Krojevi za vas“ ne nudi kroj u kome je tesno.
    for (const f of out.ok ? out.fits : []) {
      const e = evaluate(model, b, f.fit)!;
      expect([e.seat, e.thigh, e.knee]).not.toContain("tesno");
    }
    expect(out.ok && out.fits.map((f) => f.fit)).not.toContain("Slim");
  });

  it("izraženiji stomak: prednost kroju sa višim strukom", () => {
    const ranked = rankFits(model, body({ tummy: "izrazen", height: 186 }), FITS);
    expect(ranked[0].fit).toBe("Relaxed");
    expect(ranked[0].rise).toBe("visi");
  });

  it("pri istoj oceni prvo udobniji kroj", () => {
    const same: FitModel = { ...model, patterns: { Slim: synth({}), "Regular Slim": synth({}) } };
    const ranked = rankFits(same, body({ thighs: "uze" }), ["Slim", "Regular Slim"]);
    expect(ranked.map((e) => e.fit)).toEqual(["Regular Slim", "Slim"]);
  });

  it("struk veći od najvećeg broja: kaže da je tesan", () => {
    const out = advise(model, {
      ...body({ waistCm: 150 }),
      fit: "Regular Slim",
      sizes: [...SIZE_STEPS],
      fits: FITS,
    });
    expect(out.ok && out.zones.struk).toBe("tesan");
    expect(out.ok && out.verdict.text).toContain("tesan");
  });

  it("sledeći veći broj na stanju", () => {
    expect(inStockFrom(model, "Regular Slim", "33", ["31", "34", "36"])).toBe("34");
    expect(inStockFrom(model, "Regular Slim", "38", ["31", "34"])).toBeNull();
  });

  it("kupac nikad ne dobija mere: u odgovoru su jedini brojevi oznake brojeva", () => {
    for (const b of grid.slice(0, 400)) {
      for (const fit of FITS) {
        const out = advise(model, {
          ...b,
          fit,
          sizes: ["32", "33", "36"],
          fits: FITS,
          inseam: { "33": 86 },
        });
        const numbers = JSON.stringify(out).match(/\d+(?:[.,]\d+)?/g) ?? [];
        for (const n of numbers) expect(SIZE_STEPS).toContain(n);
      }
    }
  });

  it("kroj bez šablona: savetnik koristi javno pravilo", () => {
    expect(
      advise(model, { ...body(), fit: "Bootcut", sizes: [...SIZE_STEPS], fits: FITS }),
    ).toEqual({ ok: false });
  });
});

describe("zapis mera i pomoćne funkcije", () => {
  it("prihvata potpun zapis, odbija nepotpun", () => {
    expect(parseFitModel(model)).not.toBeNull();
    expect(parseFitModel(null)).toBeNull();
    expect(parseFitModel({ ...model, version: "1" })).toBeNull();
    const { "40": _drop, ...fewer } = model.patterns["Regular Slim"].sizes;
    const broken = {
      ...model,
      patterns: {
        ...model.patterns,
        "Regular Slim": { ...model.patterns["Regular Slim"], sizes: fewer },
      },
    };
    expect(parseFitModel(broken)).toBeNull();
  });

  it("upisane dužine po kroju: najduža po broju, nevažeće se preskaču", () => {
    expect(
      inseamsByFit([
        { fit: "Slim", inseam_cm: { "32": 84, "33": "x" } },
        { fit: "Slim", inseam_cm: { "32": 86, "34": 200 } },
        { fit: null, inseam_cm: { "32": 90 } },
        { fit: "Relaxed", inseam_cm: null },
      ]),
    ).toEqual({ Slim: { "32": 86 } });
  });

  it("ograničenje zahteva po adresi", () => {
    const t = 1_000_000;
    expect(allow("test:a", 2, 1000, t)).toBe(true);
    expect(allow("test:a", 2, 1000, t + 1)).toBe(true);
    expect(allow("test:a", 2, 1000, t + 2)).toBe(false);
    expect(allow("test:b", 2, 1000, t + 2)).toBe(true);
    expect(allow("test:a", 2, 1000, t + 1001)).toBe(true);
  });
});
