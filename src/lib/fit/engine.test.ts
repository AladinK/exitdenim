// Provera motora na IZMIŠLJENIM merama (prave mere krojeva su poslovna tajna i ne ulaze ovde).
// Isti testovi mogu da se puste i na pravim merama, sa fajla van repozitorijuma:
//   FIT_MODEL_FILE=/putanja/model.json npx vitest run src/lib/fit/engine.test.ts
// Ovo proverava ponašanje programa. Koliko broj stvarno stoji na čoveku pokazuju samo kupci.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildFitData } from "./data.server";
import { adviseAll, adviseProduct, candidates, needOf } from "./engine.server";
import { acceptable, resolveProduct } from "./resolve";
import { resultView } from "./text";
import { EMPTY_PROFILE, FIT_INPUT } from "./types";
import type { FitAdviceResponse, FitProfile, SizeAdvice, Thighs } from "./types";

const SIZES = ["31", "32", "33", "34", "36", "38", "40"];
const at = (s: string | null) => (s === null ? -1 : SIZES.indexOf(s));

/** Izmišljen kroj, namerno drugačiji od naših: brojevi rastu brže, a mere su zaokružene. */
const pattern = (thigh: number, inseam: number, rise: number, waist = 0) => ({
  sizes: Object.fromEntries(
    SIZES.map((s) => {
      const w = Number(s) * 1.6 - 12 + waist;
      return [s, { w, h: w + 12.3, t: w * 0.5 + thigh, fr: rise, br: rise + 9, in: inseam }];
    }),
  ),
});
const INVENTED = {
  v2: {
    version: "test",
    reference: "Regular Slim",
    weight: { height: 170, at: 70, waist: 78, light: 0.5, heavy: 0.7, tummyKg: 8 },
    waist: { min: 0.4, uze: 1.2, taman: 3.5, komotno: 5, max: 14, zones: [1.8, 7, 10.5] },
    thigh: { min: 0.2, uze: 1.5, taman: 3, komotno: 5, zones: [2.5, 9] },
    seat: { min: 1, zones: [4, 14] },
    referenceFeel: { uze: -0.8, taman: 0, komotno: 0.8 },
    hipRatio: { ravan: 0.82, prosecan: 0.85, izrazen: 0.9 },
    thighRatio: { uze: 0.52, prosecne: 0.57, jace: 0.62 },
    cost: { under: 2.5, thigh: 4, between: 1, edge: 0.8 },
    conflict: 8,
    conflictWaist: 18,
    length: {
      legRatio: 0.47,
      habit: 4,
      zones: [-14, -5, 2, 6],
      penalty: {
        "iznad-clanka": 3,
        "do-clanka": 2,
        "do-patike": 0,
        "preko-patike": 0,
        "nabira-se": 0,
      },
      perCm: 0.3,
      wish: 1.5,
    },
    rank: {
      waist: 0.25,
      thigh: 0.8,
      order: { "Regular Slim": 0, Relaxed: 0.3, Cropped: 0.3, Slim: 0.5 },
      slim: 2.5,
      rise: 0.5,
      strong: 2,
      unsure: 1,
      raised: 2.5,
    },
    offset: { Slim: -1.5 },
  },
  patterns: {
    Slim: pattern(9, 90, 21.5, -0.5),
    "Regular Slim": pattern(10.5, 90, 22.5),
    Relaxed: pattern(12, 90, 23.5, 0.5),
    Cropped: pattern(10, 77, 23.5, -0.5),
  },
};

const file = process.env.FIT_MODEL_FILE;
const MODEL = file ? (JSON.parse(readFileSync(file, "utf8")) as typeof INVENTED) : INVENTED;
const FITS = ["Slim", "Regular Slim", "Relaxed", "Cropped"];
const jeans = FITS.map((fit) => ({
  id: fit,
  fit,
  category: "jeans",
  sizes: SIZES,
  inseam_cm: null,
}));
const data = buildFitData(MODEL, null, jeans)!;

const profile = (p: Partial<FitProfile>): FitProfile => ({ ...EMPTY_PROFILE, ...p });
type Ok = Extract<FitAdviceResponse, { ok: true }>;
const ask = (p: Partial<FitProfile>, d = data): Ok => {
  const r = adviseAll(d, profile(p));
  if (!r.ok) throw new Error("nema preporuke");
  return r;
};
const of = (r: Ok, id: string): SizeAdvice => r.results[r.byProduct[id]];

/** Ono što mora da važi za svaku preporuku, bez obzira na ulaz. */
function check(p: Partial<FitProfile>, r = ask(p)) {
  const need = needOf(data, profile(p))!;
  for (const product of data.products) {
    const a = of(r, product.id);
    const label = `${product.id} ${JSON.stringify(p)}`;
    const { min, max } = data.calibration.waist;
    const offset = Math.min(0, data.calibration.offset[product.fit ?? ""] ?? 0);
    if (a.state === "NO_FIT") {
      if (a.size || a.other || a.between || a.zones || !a.noFit)
        throw new Error(`NO_FIT sa brojem: ${label}`);
      if (r.fits.some((f) => f.fit === product.fit)) throw new Error(`NO_FIT u izboru: ${label}`);
      // „Nema broja“ sme da se kaže samo kad zaista nijedan ne može da stane.
      for (const [size, g] of Object.entries(product.sizes)) {
        const waist = g.waist - need.waist;
        const seat = g.hip === null || need.hip === null ? Infinity : g.hip - need.hip;
        if (
          waist >= min + offset &&
          waist <= max &&
          g.thigh - need.thigh >= data.calibration.thigh.min &&
          seat >= data.calibration.seat.min
        )
          throw new Error(`NO_FIT, a ${size} može: ${label}`);
      }
      continue;
    }
    if (!a.size || !product.sizes[a.size]) throw new Error(`izmišljen broj: ${label}`);
    for (const size of [a.size, a.other?.size, ...(a.between ?? [])]) {
      if (!size) continue;
      const g = product.sizes[size];
      if (!g) throw new Error(`ponuđen broj koga nema: ${label}`);
      const waist = g.waist - need.waist;
      const thigh = g.thigh - need.thigh;
      if (waist < min + offset - 1e-9 || waist > max + 1e-9)
        throw new Error(`pojas ne može: ${size} ${label}`);
      if (thigh < data.calibration.thigh.min - 1e-9)
        throw new Error(`butina ne može: ${size} ${label}`);
    }
    if (a.other) {
      const step = at(a.other.size) - at(a.size);
      if (Math.abs(step) !== 1 || (step < 0 ? "uze" : "komotnije") !== a.other.feel)
        throw new Error(`pogrešan drugi broj: ${label}`);
      // TEST 08: „manji bi bio tesan“ i „probaj manji“ ne smeju zajedno.
      if (step < 0 && a.reasons.some((x) => x === "butina" || x === "sediste"))
        throw new Error(`protivrečno: ${label}`);
    }
    if (a.between && a.state !== "NEEDS_MEASUREMENT") throw new Error(`između bez mere: ${label}`);
    if (a.between && !a.between.includes(a.size))
      throw new Error(`između bez svog broja: ${label}`);
    // Ocene moraju da prate mere baš tog broja.
    const g = product.sizes[a.size];
    const smaller = product.sizes[SIZES[at(a.size) - 1]];
    const c = data.calibration;
    const zone = (v: number, z: readonly number[], names: string[]) =>
      names[z.filter((edge) => v >= edge).length];
    const thigh = zone(g.thigh - need.thigh, c.thigh.zones, ["pripijeno", "dovoljno", "komotno"]);
    const waist = zone(g.waist - need.waist, c.waist.zones, [
      "pripijen",
      "taman",
      "malo-komotan",
      "komotan",
    ]);
    // Kad se podaci ne slažu, ocena nema.
    if ((a.zones === null) !== need.conflict) throw new Error(`ocene i sukob: ${label}`);
    if (a.zones && (a.zones.butine !== thigh || a.zones.struk !== waist))
      throw new Error(`ocene: ${label}`);
    // „Broj prati tvoje butine“ sme da se kaže samo kad bi manji broj zaista mogao.
    if (a.reasons.includes("mesto-u-butini")) {
      const target = need.waistEase + (c.offset[product.fit ?? ""] ?? 0);
      if (!smaller || smaller.waist - need.waist < min + offset)
        throw new Error(`manji je tesan u pojasu, a piše butina: ${label}`);
      if (need.thighEase <= smaller.thigh - need.thigh)
        throw new Error(`noga staje i u manji, a piše butina: ${label}`);
      if (g.waist - need.waist < target && smaller.waist - need.waist > target)
        throw new Error(`pojas: ${label}`);
    }
    // „Stezao bi te u butinama“ i „u sedištu“ smeju da se kažu samo kad je to tačno.
    if (smaller) {
      const legs = smaller.thigh - need.thigh < c.thigh.min;
      if (a.reasons.includes("butina") && !legs) throw new Error(`nije butina: ${label}`);
      if (a.reasons.includes("sediste") && legs) throw new Error(`nije sedište: ${label}`);
    }
    if (!a.verified && a.state === "MATCH") throw new Error(`potvrđeno bez mera: ${label}`);
  }
}

describe("prijavljene greške (testovi 1–8)", () => {
  const base = { height: 180, weight: 82 };

  it("1–2: jače butine menjaju broj najviše za jedan, i bar jedan kroj zadržava isti broj", () => {
    const mid = ask({ ...base, thighs: "prosecne" });
    const strong = ask({ ...base, thighs: "jace" });
    for (const id of FITS) {
      const step = at(of(strong, id).size) - at(of(mid, id).size);
      expect(step, id).toBeGreaterThanOrEqual(0);
      expect(step, id).toBeLessThanOrEqual(1);
    }
    const first = strong.fits[0];
    expect(strong.results[first.result].size).toBe(of(mid, first.fit).size);
  });

  it("3–4: uz izmeren struk jače butine ne guraju broj dva koraka gore", () => {
    const mid = ask({ ...base, waistCm: 86, thighs: "prosecne" });
    const strong = ask({ ...base, waistCm: 86, thighs: "jace" });
    for (const id of FITS)
      expect(at(of(strong, id).size) - at(of(mid, id).size), id).toBeLessThanOrEqual(1);
    const first = strong.fits[0];
    expect(strong.results[first.result].size).toBe(of(mid, first.fit).size);
  });

  it("struk se ne preračunava u deblju butinu", () => {
    const a = needOf(data, profile({ ...base, waistCm: 86, thighs: "jace" }))!;
    const b = needOf(data, profile({ ...base, waistCm: 96, thighs: "jace" }))!;
    expect(a.thigh).toBe(b.thigh);
  });

  it("5–6: 184 i 185 cm daju isti broj u svakom kroju", () => {
    const a = ask({ height: 184, weight: 82, thighs: "jace" });
    const b = ask({ height: 185, weight: 82, thighs: "jace" });
    // Promena od 1 cm sme da pomeri samo broj koji je već na granici („između dva broja“).
    for (const id of FITS)
      if (of(a, id).size !== of(b, id).size)
        expect(of(a, id).between ?? of(b, id).between, id).not.toBeNull();
    const first = a.fits[0];
    expect(b.results[b.fits[0].result].size).toBe(a.results[first.result].size);
  });

  it("7: struk veći od najvećeg broja znači da broja nema, bez preporuke i dugmeta", () => {
    const r = ask({ ...base, waistCm: 115, thighs: "jace" });
    expect(r.fits).toEqual([]);
    for (const id of FITS) {
      const a = of(r, id);
      expect(a.state).toBe("NO_FIT");
      expect(a.size).toBeNull();
      const shown = resolveProduct(r, { id, stock: Object.fromEntries(SIZES.map((s) => [s, 5])) })!;
      expect(acceptable(shown)).toBeNull();
      expect(shown.other).toBeNull();
    }
  });

  it("8: nikad „manji bi bio tesan“ uz ponuđen manji broj", () => {
    for (let weight = 60; weight <= 120; weight++)
      for (const thighs of ["prosecne", "jace"] as const) check({ height: 178, weight, thighs });
  });
});

const heights = Array.from({ length: 13 }, (_, i) => 150 + i * 5);

describe("pravila na celom opsegu", () => {
  const weights = Array.from({ length: 31 }, (_, i) => 50 + i * 3);
  const THIGHS: (Thighs | null)[] = [null, "uze", "prosecne", "jace"];
  const TUMMY = [null, "ravan", "izrazen"] as const;
  const FEEL = [null, "uze", "taman", "komotno"] as const;

  it("preko 10.000 kupaca: svaka preporuka je moguća i bez protivrečnosti", () => {
    let n = 0;
    for (const height of heights)
      for (const weight of weights)
        for (const thighs of THIGHS)
          for (const tummy of TUMMY)
            for (const feel of FEEL) {
              check({ height, weight, thighs, tummy, feel });
              n++;
            }
    expect(n).toBeGreaterThan(10_000);
  });

  it("isto važi za izmeren struk, farmerke i uobičajen broj", () => {
    for (let waistCm: number = FIT_INPUT.waistCm.min; waistCm <= FIT_INPUT.waistCm.max; waistCm++)
      for (const thighs of THIGHS)
        for (const feel of FEEL) {
          check({ waistCm, thighs, feel });
          check({ height: 183, weight: 84, waistCm, thighs, feel });
        }
    for (let waist: number = FIT_INPUT.refWaist.min; waist <= FIT_INPUT.refWaist.max; waist += 0.5)
      for (let thigh: number = FIT_INPUT.refThigh.min; thigh <= FIT_INPUT.refThigh.max; thigh++)
        check({ ref: { waist, thigh, inseam: 82, hip: null } });
    for (const usual of SIZES)
      for (const weight of weights) check({ usual, height: 180, weight, thighs: "jace" });
  });

  it("kilogram i centimetar pomeraju broj najviše za jedan, i nikad unazad", () => {
    for (const thighs of THIGHS)
      for (const feel of FEEL)
        for (let height = 155; height < 205; height += 5) {
          let before = ask({ height, weight: 50, thighs, feel });
          for (let weight = 51; weight <= 140; weight++) {
            const now = ask({ height, weight, thighs, feel });
            for (const id of FITS) {
              const [x, y] = [of(before, id).size, of(now, id).size];
              if (!x || !y) continue;
              const step = at(y) - at(x);
              if (step < 0 || step > 1)
                throw new Error(`${id} ${height}/${weight} ${thighs} ${feel}: ${x} → ${y}`);
            }
            before = now;
          }
          for (let weight = 55; weight <= 130; weight += 5) {
            const lower = ask({ height, weight, thighs, feel });
            const higher = ask({ height: height + 1, weight, thighs, feel });
            for (const id of FITS) {
              const [x, y] = [of(lower, id).size, of(higher, id).size];
              if (x && y && Math.abs(at(x) - at(y)) > 1)
                throw new Error(`${id} ${height}→${height + 1}/${weight}: ${x} → ${y}`);
            }
          }
        }
  });

  it("nema rupe: ko ima broj za kilogram manje i za kilogram više, ima ga i između", () => {
    for (const thighs of THIGHS)
      for (const tummy of [null, "izrazen"] as const)
        for (const feel of FEEL)
          for (const height of heights) {
            const rows: (string | null)[][] = [];
            for (let weight = 50; weight <= 140; weight++) {
              const r = ask({ height, weight, thighs, tummy, feel });
              rows.push(FITS.map((id) => of(r, id).size));
            }
            FITS.forEach((id, k) => {
              const row = rows.map((x) => x[k]);
              const first = row.findIndex(Boolean);
              const last = row.length - 1 - [...row].reverse().findIndex(Boolean);
              const hole = row.findIndex((x, i) => !x && i > first && i < last);
              if (first >= 0 && hole >= 0)
                throw new Error(`${id} ${height}/${50 + hole} ${thighs} ${tummy} ${feel}: rupa`);
            });
          }
  });

  it("broj iznad granice za butine je samo privremen, uz traženu meru", () => {
    let seen = 0;
    for (const thighs of THIGHS)
      for (const tummy of TUMMY)
        for (const feel of FEEL)
          for (const height of heights)
            for (const weight of weights) {
              const p = { height, weight, thighs, tummy, feel };
              const r = ask(p);
              for (const id of FITS) {
                const a = of(r, id);
                if (a.state !== "NEEDS_MEASUREMENT" || a.between) continue;
                seen++;
                expect(a.reasons.some((x) => x === "butina" || x === "sediste")).toBe(true);
                const v = resultView({ ...a, basis: r.basis, conflict: r.conflict } as never, id);
                expect(v.lines[0]).toMatch(/Izmeri farmerke koje ti dobro stoje/);
                expect(v.lines[0]).not.toMatch(/Između dve/);
                expect(v.precise?.first).toBe(true);
                expect(acceptable({ ...a, inStock: true } as never)).toBeNull();
              }
            }
    if (!file) expect(seen).toBeGreaterThan(0);
  });

  it("veći struk nikad ne daje manji broj", () => {
    for (const thighs of THIGHS)
      for (const feel of FEEL)
        for (const id of FITS) {
          let last = -1;
          for (let w: number = FIT_INPUT.waistCm.min; w <= FIT_INPUT.waistCm.max; w += 0.5) {
            const { size } = of(ask({ height: 182, weight: 84, waistCm: w, thighs, feel }), id);
            if (!size) continue;
            expect(at(size), `${id} struk ${w}`).toBeGreaterThanOrEqual(last);
            last = at(size);
          }
        }
  });

  it("jače butine nikad ne daju manji broj ni užu nogu", () => {
    for (const height of heights)
      for (const weight of weights)
        for (const feel of FEEL) {
          const rows = (["uze", "prosecne", "jace"] as const).map((thighs) =>
            ask({ height, weight, thighs, feel }),
          );
          for (const id of FITS)
            for (let i = 1; i < rows.length; i++) {
              const [x, y] = [of(rows[i - 1], id).size, of(rows[i], id).size];
              if (x && y) expect(at(y), `${id} ${height}/${weight}`).toBeGreaterThanOrEqual(at(x));
            }
        }
  });

  it("ko je izmerio svoje farmerke, broj mu ne zavisi od visine i kilaže", () => {
    const ref = { waist: 43, thigh: 31, inseam: 82, hip: null };
    const sizes = (p: Partial<FitProfile>) => FITS.map((id) => of(ask({ ref, ...p }), id).size);
    const expected = sizes({});
    for (const height of heights)
      for (const weight of [55, 80, 120])
        expect(sizes({ height, weight, waistCm: 100, thighs: "jace" })).toEqual(expected);
  });
});

describe("redosled dokaza", () => {
  it("jači dokaz pobeđuje slabiji", () => {
    const all: Partial<FitProfile> = {
      height: 180,
      weight: 82,
      usual: "36",
      waistCm: 90,
      worn: { productId: "x", fit: "Relaxed", size: "33" },
      ref: { waist: 43, thigh: 31, inseam: 82, hip: null },
    };
    const order = ["farmerke", "potvrdjen-par", "struk", "uobicajen-broj", "visina-tezina"];
    const drop = ["ref", "worn", "waistCm", "usual"] as const;
    const p = { ...all };
    order.forEach((basis, i) => {
      expect(ask(p).basis).toBe(basis);
      if (drop[i]) p[drop[i]] = null;
    });
  });

  it("bez podataka nema preporuke; sama visina ili „drugi broj“ nisu dovoljni", () => {
    const none = { ok: false, missing: true };
    expect(adviseAll(data, EMPTY_PROFILE)).toEqual(none);
    expect(adviseAll(data, profile({ height: 180 }))).toEqual(none);
    expect(adviseAll(data, profile({ usual: "drugi" }))).toEqual(none);
    // Potvrđen par modela bez mera (chino, bootcut) ne sme da izgleda kao kvar.
    const worn = { productId: "chino", fit: "Chino Slim", size: "34" };
    expect(adviseAll(data, profile({ worn }))).toEqual(none);
    expect(ask({ worn, height: 180, weight: 82 }).basis).toBe("visina-tezina");
  });

  it("sedište se ne ocenjuje kad ga kupac nije izmerio na svojim farmerkama", () => {
    const ref = { waist: 43, thigh: 31, inseam: 82, hip: null };
    for (const [hip, known] of [
      [null, false],
      [54, true],
    ] as const)
      for (const a of ask({ ref: { ...ref, hip } }).results)
        if (a.zones) expect(a.zones.sediste !== null).toBe(known);
  });

  it("isti par koji mu odgovara daje isti broj u istom kroju", () => {
    for (const fit of FITS)
      for (const size of SIZES)
        expect(of(ask({ worn: { productId: "x", fit, size } }), fit).size, `${fit} ${size}`).toBe(
          size,
        );
  });

  it("uobičajen broj i kilaža koji se ne slažu traže meru, ne pogađaju", () => {
    const r = ask({ usual: "31", height: 180, weight: 115 });
    expect(r.conflict).toBe(true);
    for (const id of FITS) {
      expect(["NEEDS_MEASUREMENT", "NO_FIT"]).toContain(of(r, id).state);
      expect(of(r, id).zones).toBeNull();
    }
  });
});

/** Smer svakog podatka, bez ijedne mere: šta je veće mora da vuče ka većem, i obrnuto. */
describe("šta svaki podatak menja", () => {
  const flat = (fit: string, size: string) => {
    const g = MODEL.patterns[fit as "Slim"].sizes[size];
    return { waist: g.w, thigh: g.t, inseam: g.in, hip: g.h };
  };
  const total = (r: Ok) => FITS.reduce((n, id) => n + at(of(r, id).size), 0);

  it("farmerke iste kao naše daju baš taj broj, i sve ocene kao na njima", () => {
    for (const fit of FITS)
      for (const size of SIZES) {
        const a = of(ask({ ref: flat(fit, size) }), fit);
        expect(a, `${fit} ${size}`).toMatchObject({
          size,
          zones: { struk: "taman", butine: "dovoljno", duzina: "do-patike" },
        });
        expect(a.zones!.sediste, `${fit} ${size}`).not.toBe("pripijeno");
      }
  });

  it("cilja se baš pojas farmerki koje mu stoje: ne sabira se još jedan dodatak", () => {
    const ref = { waist: 44, thigh: 31, inseam: 82, hip: null };
    const mine = needOf(data, profile({ ref }))!;
    expect(mine.waist + mine.waistEase).toBeCloseTo(88);
    const worn = { productId: "x", fit: "Relaxed", size: "34" };
    const pair = needOf(data, profile({ worn }))!;
    expect(pair.waist + pair.waistEase).toBeCloseTo(MODEL.patterns.Relaxed.sizes["34"].w * 2);
  });

  it("ko nosi osetno širu nogavicu ne dobija broj u kom bi ga butina stezala", () => {
    for (const size of ["32", "33", "34"]) {
      const ref = flat("Regular Slim", size);
      const a = of(ask({ ref: { ...ref, thigh: ref.thigh + 1.7, hip: null } }), "Regular Slim");
      expect(at(a.size), size).toBeGreaterThan(at(size));
      expect(a.reasons.some((x) => x === "butina" || x === "mesto-u-butini")).toBe(true);
    }
  });

  it("uz izmerene farmerke „uže“ i „komotnije“ pomeraju broj u svom smeru", () => {
    let moved = 0;
    for (let waist = 40; waist <= 50; waist += 0.5) {
      const ref = { waist, thigh: waist * 0.7, inseam: 82, hip: null };
      const [less, mid, more] = (["uze", "taman", "komotno"] as const).map((feel) =>
        total(ask({ ref, feel })),
      );
      expect(less).toBeLessThanOrEqual(mid);
      expect(mid).toBeLessThanOrEqual(more);
      if (less < more) moved++;
    }
    expect(moved).toBeGreaterThan(0);
  });

  it("bez izbora: visina i težina ciljaju komotnije, izmeren struk taman", () => {
    const sizes = (p: Partial<FitProfile>) => FITS.map((id) => of(ask(p), id).size);
    for (let weight = 60; weight <= 110; weight += 2)
      expect(sizes({ height: 180, weight })).toEqual(
        sizes({ height: 180, weight, feel: "komotno" }),
      );
    for (let waistCm = 76; waistCm <= 100; waistCm++)
      expect(sizes({ waistCm })).toEqual(sizes({ waistCm, feel: "taman" }));
  });

  it("viši a isto težak je u struku uži; izraženiji stomak je širi", () => {
    const need = (p: Partial<FitProfile>) => needOf(data, profile({ weight: 85, ...p }))!.waist;
    expect(need({ height: 190 })).toBeLessThan(need({ height: 175 }));
    expect(need({ height: 180, tummy: "izrazen" })).toBeGreaterThan(need({ height: 180 }));
    const sum = (p: Partial<FitProfile>) =>
      Array.from({ length: 20 }, (_, i) => total(ask({ weight: 65 + i * 2, ...p }))).reduce(
        (x, y) => x + y,
      );
    expect(sum({ height: 190 })).toBeLessThan(sum({ height: 175 }));
    expect(sum({ height: 180, tummy: "izrazen" })).toBeGreaterThan(sum({ height: 180 }));
  });

  it("tesan pojas i tesna butina su ista nevolja: cena se ne sabira", () => {
    const need = needOf(data, profile({ height: 180, weight: 90, thighs: "jace" }))!;
    const { cost } = data.calibration;
    let both = 0;
    for (const product of data.products)
      for (const x of candidates(data.calibration, need, product)) {
        const under =
          (need.waistEase + (data.calibration.offset[product.id] ?? 0) - x.waist) * cost.under;
        const short = (need.thighEase - x.thigh) * cost.thigh;
        if (under <= 0 || short <= 0) continue;
        both++;
        expect(x.cost).toBeCloseTo(Math.max(under, short));
      }
    expect(both).toBeGreaterThan(0);
  });

  it("kad kilogram promeni broj, skoro uvek je bar na jednoj strani tražena mera", () => {
    let seen = 0;
    let silent = 0;
    for (const thighs of [null, "prosecne", "jace"] as const)
      for (let height = 160; height <= 200; height += 5)
        for (let weight = 56; weight <= 120; weight++) {
          const [a, b] = [weight - 1, weight].map((w) => ask({ height, weight: w, thighs }));
          for (const id of FITS) {
            const [x, y] = [of(a, id), of(b, id)];
            if (!x.size || !y.size || x.size === y.size) continue;
            seen++;
            if (x.state !== "NEEDS_MEASUREMENT" && y.state !== "NEEDS_MEASUREMENT") silent++;
          }
        }
    expect(seen).toBeGreaterThan(50);
    expect(silent / seen).toBeLessThan(0.1);
  });
});

describe("drugi broj („uže“ / „komotnije“)", () => {
  it("dugme uvek vodi baš na broj koji na njemu piše", () => {
    let seen = 0;
    for (const height of [165, 175, 185, 195])
      for (let weight = 55; weight <= 125; weight += 2)
        for (const thighs of [null, "uze", "jace"] as const)
          for (const feel of [null, "uze", "taman", "komotno"] as const) {
            const p = { height, weight, thighs, feel };
            const r = ask(p);
            for (const id of FITS) {
              const { other } = of(r, id);
              if (!other) continue;
              seen++;
              const tapped = ask({ ...p, feel: other.feel === "uze" ? "uze" : "komotno" });
              expect(of(tapped, id).size, `${id} ${JSON.stringify(p)}`).toBe(other.size);
            }
          }
    expect(seen).toBeGreaterThan(500);
  });
});

describe("dužina i izbor kroja", () => {
  it("visina i želja za dužinom ne menjaju broj uz iste mere pojasa i butine", () => {
    const base = { waistCm: 86, thighs: "prosecne" as const };
    const sizes = (p: Partial<FitProfile>) => FITS.map((id) => of(ask({ ...base, ...p }), id).size);
    const expected = sizes({ height: 180 });
    for (const height of heights) expect(sizes({ height })).toEqual(expected);
    for (const lengthHabit of ["predugacke", "kratke"] as const)
      expect(sizes({ height: 180, lengthHabit })).toEqual(expected);
  });

  it("Cropped nema granicu u visini: napred ide kad ga dužina ili želja traže", () => {
    const first = (p: Partial<FitProfile>) =>
      ask({ weight: 82, thighs: "prosecne", ...p }).fits[0].fit;
    expect(first({ height: 180, lengthWish: "clanak" })).toBe("Cropped");
    expect(first({ height: 190 })).not.toBe("Cropped");
    // Visok kupac i dalje vidi Cropped u spisku, samo ne prvi.
    expect(ask({ height: 190, weight: 82 }).fits.map((f) => f.fit)).toContain("Cropped");
  });

  it("„uglavnom su mi predugačke“ pomera Cropped napred, a dužinu nikad ne skraćuje", () => {
    let moved = 0;
    const place = (p: Partial<FitProfile>) => ask(p).fits.findIndex((f) => f.fit === "Cropped");
    const zones = ["iznad-clanka", "do-clanka", "do-patike", "preko-patike", "nabira-se"];
    for (let height = 165; height <= 200; height++) {
      const p = { height, weight: 82, thighs: "prosecne" as const };
      const long = place({ ...p, lengthHabit: "predugacke" });
      expect(long).toBeLessThanOrEqual(place(p));
      if (long < place(p)) moved++;
    }
    expect(moved).toBeGreaterThan(0);
    const ref = { waist: 43, thigh: 31, inseam: 82, hip: null };
    for (const id of FITS) {
      const zone = (lengthHabit: FitProfile["lengthHabit"]) =>
        zones.indexOf(of(ask({ ref, lengthHabit }), id).zones!.duzina);
      expect(zone("predugacke")).toBeGreaterThanOrEqual(zone(null));
      expect(zone("kratke")).toBeLessThanOrEqual(zone(null));
    }
  });

  it("redosled: noga bez većeg pojasa, siguran broj i mesto u butini idu napred", () => {
    // Uz vrlo veliku kaznu mora da odluči baš taj razlog; tako se vidi da kazna zaista radi.
    const withRank = (rank: object) => ({
      ...data,
      calibration: { ...data.calibration, rank: { ...data.calibration.rank, ...rank } },
    });
    const legs = (a: SizeAdvice) =>
      a.reasons.some((x) => x === "butina" || x === "sediste" || x === "mesto-u-butini");
    const unsure = (a: SizeAdvice) => a.state === "NEEDS_MEASUREMENT";
    const seen = { legs: 0, unsure: 0, strong: 0 };
    for (let height = 165; height <= 200; height += 5)
      for (let weight = 60; weight <= 115; weight++) {
        const p = { height, weight, thighs: "jace" as const };
        const list = (r: Ok) => r.fits.map((f) => ({ fit: f.fit, ...r.results[f.result] }));
        for (const [key, late, d] of [
          ["legs", legs, withRank({ raised: 1000 })],
          ["unsure", unsure, withRank({ unsure: 1000 })],
        ] as const) {
          const order = list(ask(p, d)).map(late);
          expect(order, `${key} ${height}/${weight}`).toEqual([...order].sort());
          if (order.includes(true) && order.includes(false)) seen[key]++;
        }
        const first = (thighs: Thighs, strong: number) =>
          ask({ ...p, thighs }, withRank({ strong })).fits[0]?.fit;
        expect(first("prosecne", 1000)).toBe(first("prosecne", 0));
        if (first("jace", 1000) !== first("jace", 0)) seen.strong++;
      }
    for (const [key, n] of Object.entries(seen)) expect(n, key).toBeGreaterThan(0);
  });

  it("izraženiji stomak: krojevi višeg pojasa idu napred", () => {
    const wins = (tummy: FitProfile["tummy"]) => {
      let n = 0;
      for (let waistCm = 80; waistCm <= 100; waistCm++)
        for (const height of [175, 180, 185])
          if (ask({ waistCm, height, weight: 85, tummy }).fits[0]?.fit === "Relaxed") n++;
      return n;
    };
    expect(wins("izrazen")).toBeGreaterThan(wins("prosecan"));
  });

  it("uži kroj ide prvi samo kupcu užih butina koji traži uže", () => {
    let asked = 0;
    for (const height of [170, 180, 190])
      for (let weight = 65; weight <= 110; weight += 1)
        for (const thighs of [null, "prosecne", "jace"] as const)
          for (const feel of [null, "uze", "komotno"] as const) {
            const { fits } = ask({ height, weight, thighs, feel });
            if (fits.length > 1) expect(fits[0].fit, `${height}/${weight}`).not.toBe("Slim");
            const wish = ask({ height, weight, thighs: "uze", feel: "uze" }).fits[0];
            if (wish?.fit === "Slim") asked++;
          }
    expect(asked).toBeGreaterThan(0);
  });
});

describe("mere, izuzeci i zalihe", () => {
  const row = (o: object) => ({
    product_id: null as string | null,
    pattern_id: "Relaxed",
    size: "34",
    waist_flat: null,
    hip: null,
    thigh: null,
    front_rise: null,
    back_rise: null,
    inseam: null,
    status: "tehnicki-list",
    ...o,
  });
  const rows = (status: string, extra: object[] = []) => ({
    version: 7,
    rows: [
      ...Object.entries(MODEL.patterns).flatMap(([pattern_id, p]) =>
        Object.entries(p.sizes).map(([size, s]) =>
          row({
            pattern_id,
            size,
            waist_flat: s.w,
            hip: s.h,
            thigh: s.t,
            front_rise: s.fr,
            back_rise: s.br,
            inseam: s.in,
            status,
          }),
        ),
      ),
      ...(extra as ReturnType<typeof row>[]),
    ],
  });

  it("neproverene mere daju samo procenu; proverene uz meru kupca daju potvrdu", () => {
    const p = { waistCm: 84, thighs: "prosecne" as const, feel: "taman" as const };
    const sheet = buildFitData(MODEL, rows("tehnicki-list"), jeans)!;
    const checked = buildFitData(MODEL, rows("provereno"), jeans)!;
    expect(sheet.measurements).toBe(7);
    for (const id of FITS) {
      expect(of(ask(p, sheet), id).state).not.toBe("MATCH");
      expect(of(ask(p, checked), id)).toMatchObject({ state: "MATCH", verified: true });
      // Visina i težina su i uz proverene mere samo procena.
      expect(of(ask({ height: 180, weight: 82 }, checked), id).state).not.toBe("MATCH");
    }
  });

  it("par koji mu odgovara potvrđuje broj samo ako su i njegove mere proverene", () => {
    const worn = { productId: "Slim", fit: "Slim", size: "34" };
    const own = SIZES.map((size) =>
      row({
        product_id: "Slim",
        pattern_id: "Slim",
        size,
        waist_flat: MODEL.patterns.Slim.sizes[size].w,
      }),
    );
    const all = buildFitData(MODEL, rows("provereno"), jeans)!;
    expect(of(ask({ worn }, all), "Relaxed").state).toBe("MATCH");
    const some = buildFitData(MODEL, rows("provereno", own), jeans)!;
    expect(of(ask({ worn }, some), "Relaxed")).toMatchObject({ state: "ESTIMATE", verified: true });
  });

  it("model bez brojeva u sredini ne tvrdi da je i najveći broj tesan", () => {
    const d = buildFitData(MODEL, null, [{ ...jeans[1], sizes: ["31", "40"] }])!;
    const why = new Set<string | null>();
    for (let waistCm = 66; waistCm <= 130; waistCm++)
      why.add(of(ask({ waistCm, thighs: "uze" }, d), "Regular Slim").noFit);
    expect([...why]).toEqual(expect.arrayContaining(["pojas-tesan", "broj-ne-postoji"]));
  });

  it("ravne mere postaju obimi; dužina iz izuzetka je preča od polja modela", () => {
    const s34 = MODEL.patterns.Relaxed.sizes["34"];
    const own = row({ product_id: "Relaxed", inseam: s34.in - 5 });
    const cat = jeans.map((p) => ({ ...p, inseam_cm: { "33": 71, "34": 71 } }));
    const d = buildFitData(MODEL, rows("tehnicki-list", [own]), cat)!;
    const sizes = d.products.find((x) => x.id === "Relaxed")!.sizes;
    expect(sizes["34"]).toMatchObject({
      waist: s34.w * 2,
      thigh: s34.t * 2,
      hip: s34.h * 2,
      inseam: s34.in - 5,
    });
    expect(sizes["33"].inseam).toBe(71);
    expect(sizes["36"].inseam).toBe(MODEL.patterns.Relaxed.sizes["36"].in);
  });

  it("izuzetak za jedan model menja samo taj model", () => {
    const own = row({
      product_id: "Relaxed",
      waist_flat: MODEL.patterns.Relaxed.sizes["34"].w - 3,
    });
    const twin = { ...jeans[2], id: "blizanac" };
    const d = buildFitData(MODEL, rows("provereno", [own]), [...jeans, twin])!;
    const find = (id: string) => d.products.find((x) => x.id === id)!.sizes["34"];
    expect(find("blizanac").waist - find("Relaxed").waist).toBeCloseTo(6);
    expect(find("Relaxed").thigh).toBe(find("blizanac").thigh);
    // Izuzetak nije proveren, pa ni model više nije.
    expect(find("Relaxed").verified).toBe(false);
  });

  it("model bez mera nema izmišljen broj; pantalone ne nasleđuju mere farmerki", () => {
    const d = buildFitData(MODEL, null, [
      ...jeans,
      { id: "chino", fit: "Slim", category: "chino", sizes: SIZES, inseam_cm: null },
      { id: "bootcut", fit: "Bootcut", category: "jeans", sizes: SIZES, inseam_cm: null },
    ])!;
    const r = ask({ height: 180, weight: 82 }, d);
    for (const id of ["chino", "bootcut"])
      expect(of(r, id)).toMatchObject({ size: null, noFit: "nema-mera", zones: null });
    expect(r.fits.map((f) => f.fit)).not.toContain("Bootcut");
  });

  it("chino dobija broj tek iz svog kroja, a obrisan red osnovnog kroja ne gasi preporuku", () => {
    const s = MODEL.patterns.Slim.sizes["34"];
    const own = row({ pattern_id: "Chino Slim", waist_flat: s.w, thigh: s.t, inseam: s.in });
    const all = rows("tehnicki-list", [own]);
    const d = buildFitData(
      MODEL,
      { ...all, rows: all.rows.filter((r) => r.pattern_id !== "Regular Slim" || r.size !== "34") },
      [...jeans, { id: "chino", fit: "Slim", category: "chino", sizes: SIZES, inseam_cm: null }],
    )!;
    const find = (id: string) => Object.keys(d.products.find((x) => x.id === id)!.sizes);
    expect(find("chino")).toEqual(["34"]);
    expect(find("Regular Slim")).not.toContain("34");
    expect(ask({ usual: "34" }, d).basis).toBe("uobicajen-broj");
    // Chino nije kroj farmerki, pa ne ulazi u izbor kroja.
    expect(ask({ usual: "34" }, d).fits.map((f) => f.fit)).not.toContain("Chino Slim");
  });

  it("broj koji se u modelu ne šije nikad se ne predlaže", () => {
    const d = buildFitData(MODEL, null, [{ ...jeans[1], sizes: ["31", "38", "40"] }])!;
    for (let weight = 50; weight <= 140; weight++) {
      const a = of(ask({ height: 180, weight }, d), "Regular Slim");
      for (const s of [a.size, a.other?.size]) if (s) expect(["31", "38", "40"]).toContain(s);
    }
  });

  it("zalihe menjaju stanje, a nikad broj po meri", () => {
    const r = ask({ height: 180, weight: 82, thighs: "prosecne" });
    const a = of(r, "Regular Slim");
    const none = resolveProduct(r, { id: "Regular Slim", stock: {} })!;
    expect(none).toMatchObject({
      state: "OUT_OF_STOCK",
      size: a.size,
      inStock: false,
      other: null,
    });
    expect(acceptable(none)).toBeNull();
    const some = resolveProduct(r, { id: "Regular Slim", stock: { [a.size!]: 2 } })!;
    expect(some).toMatchObject({ size: a.size, state: a.state, inStock: true });
    expect(resolveProduct(r, { id: "nepoznat", stock: {} })).toBeNull();
  });

  it("odgovor kupcu ne sadrži nijednu meru", () => {
    const numbers = JSON.stringify(ask({ height: 180, weight: 82, thighs: "jace" })).match(
      /-?\d+(\.\d+)?/g,
    )!;
    const allowed = new Set([...SIZES, "0", "1", "2", "3", "4", "5", "6", "2.0"]);
    if (!file) for (const n of numbers) expect(allowed, n).toContain(n);
  });

  it("nepotpuna kalibracija ili mere: motor staje, ne pogađa", () => {
    expect(buildFitData({ patterns: MODEL.patterns }, null, jeans)).toBeNull();
    const { Relaxed } = MODEL.patterns;
    expect(buildFitData({ ...MODEL, patterns: { Relaxed } }, null, jeans)).toBeNull();
  });
});

it("svaki model računa sam za sebe: isti odgovor za sve i za jedan", () => {
  const p = profile({ height: 176, weight: 88, thighs: "jace" });
  const need = needOf(data, p)!;
  const r = ask(p);
  for (const product of data.products)
    expect(adviseProduct(data, p, need, product).advice).toEqual(of(r, product.id));
});
