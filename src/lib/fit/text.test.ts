import { describe, expect, it } from "vitest";
import {
  ZONE_LABEL,
  announce,
  basisText,
  confirmText,
  explain,
  missingView,
  resultView,
  whatToSet,
  type ResultView,
} from "./text";
import type {
  Basis,
  NoFitReason,
  ProductAdvice,
  Reason,
  ShownState,
  SizeAdvice,
  Zones,
} from "./types";

const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T)[];
const ZONES: Zones[] = keys(ZONE_LABEL.struk).flatMap((struk) =>
  keys(ZONE_LABEL.butine).flatMap((butine) =>
    keys(ZONE_LABEL.sediste).flatMap((sediste) =>
      keys(ZONE_LABEL.duzina).map((duzina) => ({ struk, butine, sediste, duzina })),
    ),
  ),
);
const REASONS: Reason[][] = [
  ["struk"],
  ["butina"],
  ["mesto-u-butini"],
  ["struk", "kao-tvoje"],
  ["butina", "kao-tvoje"],
  ["sediste"],
];
const BASES: Basis[] = ["farmerke", "potvrdjen-par", "struk", "uobicajen-broj", "visina-tezina"];
const NO_FITS: NoFitReason[] = [
  "pojas-tesan",
  "pojas-sirok",
  "butina-tesna",
  "sediste-tesno",
  "broj-ne-postoji",
  "nema-mera",
];
const WITH_SIZE: ShownState[] = ["MATCH", "ESTIMATE", "NEEDS_MEASUREMENT", "OUT_OF_STOCK"];

const advice = (part: Partial<ProductAdvice>): ProductAdvice => ({
  state: "ESTIMATE",
  size: "34",
  other: null,
  between: null,
  zones: { struk: "taman", butine: "dovoljno", sediste: "dovoljno", duzina: "do-patike" },
  reasons: ["struk"],
  noFit: null,
  verified: false,
  basis: "visina-tezina",
  conflict: false,
  engine: "test",
  measurements: 1,
  inStock: true,
  ...part,
});

/** Sve što kupac može da pročita na kartici. */
const words = (v: ResultView) =>
  [
    v.number,
    v.fit,
    ...(v.rows ?? []).flatMap((r) => [r.label, r.value]),
    ...v.lines,
    v.basis,
    v.other,
    v.precise?.label,
    announce(v),
  ]
    .filter(Boolean)
    .join(" | ");

/** Svaka kombinacija stanja, ocena, razloga, osnove i drugog broja. */
function* everything(): Generator<[ProductAdvice, ResultView, Set<string>]> {
  for (const zones of ZONES)
    for (const reasons of REASONS)
      for (const state of WITH_SIZE)
        for (const basis of BASES)
          for (const other of [
            null,
            { size: "33", feel: "uze" as const },
            { size: "36", feel: "komotnije" as const },
          ]) {
            const between: [string, string] | null =
              state === "NEEDS_MEASUREMENT" && other
                ? ([other.size, "34"].sort() as [string, string])
                : null;
            const a = advice({
              state,
              zones,
              reasons,
              basis,
              other,
              between,
              conflict: state === "NEEDS_MEASUREMENT" && !between,
            });
            yield [
              a,
              resultView(a, "Regular Slim"),
              new Set(["34", other?.size ?? "", ...(between ?? [])]),
            ];
          }
  for (const noFit of NO_FITS)
    for (const alternatives of [false, true]) {
      const a = advice({
        state: noFit === "nema-mera" ? "ESTIMATE" : "NO_FIT",
        size: null,
        zones: null,
        reasons: [],
        noFit,
      });
      yield [a, resultView(a, "Regular Slim", alternatives), new Set()];
      yield [a, resultView(a, null, alternatives), new Set()];
    }
}

const ALL = [...everything()].map(([a, view, sizes]) => ({ a, view, sizes, text: words(view) }));
/** Prekršaji kao spisak, da provera desetina hiljada kombinacija ostane brza. */
const bad = (test: (one: (typeof ALL)[number]) => boolean) =>
  [...new Set(ALL.filter((one) => !test(one)).map((one) => one.text))].slice(0, 5);

describe("rečenice o broju, za svaku kombinaciju stanja i ocena", () => {
  it("jedine cifre su brojevi iz preporuke: nema centimetara, procenata ni oznaka šablona", () => {
    expect(bad(({ text, sizes }) => (text.match(/\d+/g) ?? []).every((n) => sizes.has(n)))).toEqual(
      [],
    );
  });

  it("nema kaiša, procenata, „vi“ ni sirovog naziva kroja", () => {
    const never = /kaiš|%|(?<!\p{L})(vam|vas|vaš|vaše)(?!\p{L})|undefined|null|Relaxed/iu;
    expect(bad(({ text }) => !never.test(text))).toEqual([]);
    expect(explain(advice({}), "Relaxed")).toContain("Regular u broju 34");
  });

  it("objašnjenje ne protivreči oceni struka i butina", () => {
    const says = (text: string, words: RegExp, holds: boolean) => words.test(text) === holds;
    const onlyIf = (text: string, words: RegExp, holds: boolean) => holds || !words.test(text);
    expect(
      bad(({ a, view }) => {
        if (view.kind !== "broj" || !a.zones) return true;
        const text = view.lines.join(" ");
        const { struk, butine } = a.zones;
        return (
          says(text, /širok|pojas komotan/, struk === "komotan") &&
          says(text, /drugi kroj/, struk === "komotan") &&
          says(text, /pojas ti stoji taman/, struk === "taman") &&
          onlyIf(text, /dovoljno prostora/, butine === "dovoljno") &&
          onlyIf(text, /butinama je komotan/, butine === "komotno") &&
          onlyIf(text, /uz butine/, butine === "pripijeno") &&
          onlyIf(text, /bez stezanja/, struk === "pripijen")
        );
      }),
    ).toEqual([]);
  });

  it("drugi broj ne protivreči objašnjenju", () => {
    expect(
      bad(({ a, view }) => {
        if (!view.other) return true;
        return /uže/.test(view.other)
          ? a.zones?.struk !== "pripijen" &&
              !a.reasons.includes("butina") &&
              !a.reasons.includes("sediste")
          : a.zones?.struk !== "komotan";
      }),
    ).toEqual([]);
  });

  it("bez broja nema ni ocena, ni drugog broja, ni dugmeta za kupovinu", () => {
    expect(
      bad(({ a, view }) =>
        a.size
          ? Boolean(view.number?.includes("34") && view.action)
          : !view.number && !view.rows && !view.other && !view.action,
      ),
    ).toEqual([]);
  });

  it("svaki red ima tekst, a rečenice počinju velikim slovom i završavaju se", () => {
    expect(
      bad(
        ({ view }) =>
          view.lines.length > 0 &&
          view.lines.every((line) => /^[A-ZŠĐČĆŽ].*[.!?]$/u.test(line)) &&
          (view.rows ?? []).every((r) => r.label && r.value),
      ),
    ).toEqual([]);
  });
});

describe("stanja kartice", () => {
  it("između dva broja: oba broja, vlasnikova rečenica i merenje ispred ostalog", () => {
    const v = resultView(advice({ state: "NEEDS_MEASUREMENT", between: ["33", "34"] }), "Slim");
    expect(v.number).toBe("33 ili 34");
    expect(v.lines[0]).toBe(
      "Između dve si veličine. Izmeri pojas farmerki koje već nosiš kako bismo preciznije odredili tvoj broj.",
    );
    expect(v.precise?.first).toBe(true);
  });

  it("noge traže veći broj od pojasa: kaže se zašto, i traže se njegove farmerke", () => {
    const need = { state: "NEEDS_MEASUREMENT", zones: { ...advice({}).zones!, struk: "komotan" } };
    const legs = resultView(advice({ ...need, reasons: ["butina"] } as never), "Slim");
    expect(legs.number).toBe("34");
    expect(legs.lines[0]).toBe(
      "Po pojasu bi ti trebao manji broj, ali bi te verovatno stezao u butinama. Izmeri farmerke koje ti dobro stoje, pa ćemo preciznije odrediti tvoj broj.",
    );
    expect(legs.precise?.first).toBe(true);
    const seat = resultView(advice({ ...need, reasons: ["sediste"] } as never), "Slim");
    expect(seat.lines[0]).toMatch(/stezao u sedištu/);
    // Kad se podaci ne slažu, to je preče od nogu.
    const both = resultView(advice({ ...need, reasons: ["butina"], conflict: true } as never));
    expect(both.lines[0]).toMatch(/ne govore isto/);
  });

  it("steže u sedištu: ne okrivljuju se butine", () => {
    const text = explain(advice({ reasons: ["sediste"] }), "Slim");
    expect(text).toMatch(/stezao u sedištu/);
    expect(text).not.toMatch(/stezao u butinama/);
    const none = advice({ state: "NO_FIT", size: null, zones: null, noFit: "sediste-tesno" });
    expect(resultView(none, "Slim").lines.join(" ")).not.toMatch(/butin/);
  });

  it("ko je farmerke već izmerio, ne traži mu se isto ponovo", () => {
    for (const conflict of [true, false]) {
      const v = resultView(
        advice({ state: "NEEDS_MEASUREMENT", basis: "farmerke", conflict, between: ["33", "34"] }),
      );
      expect(v.lines[0]).toMatch(/koje si izmerio/);
      expect(v.lines[0]).not.toMatch(/Izmeri pojas/);
      expect(v.precise?.label).toBe("Proveri mere farmerki");
    }
  });

  it("ne odgovara: krojevi se najavljuju samo kad ih strana zaista nudi", () => {
    const a = advice({ state: "NO_FIT", size: null, zones: null, noFit: "pojas-tesan" });
    expect(resultView(a, "Slim", true).lines[0]).toBe(
      "Ovaj model ti verovatno neće odgovarati. Pronašli smo krojeve koji bi mogli bolje da ti stoje.",
    );
    expect(resultView(a, "Slim").lines.join(" ")).not.toMatch(/Pronašli smo/);
  });

  it("nijedan kroj ne odgovara: ne govori se o „ovom modelu“", () => {
    const a = advice({ state: "NO_FIT", size: null, zones: null, noFit: "pojas-tesan" });
    const v = resultView(a, null);
    expect(v.lines).toEqual(["Za tvoje mere trenutno nemamo broj koji bi ti dobro stajao."]);
    expect(v.phone).toBe(true);
    expect(v.precise).not.toBeNull();
  });

  it("model bez mera ne tvrdi da ne odgovara, i ne traži merenje koje ne pomaže", () => {
    const v = resultView(advice({ size: null, zones: null, noFit: "nema-mera" }), null);
    expect(v.lines.join(" ")).not.toMatch(/neće odgovarati/);
    expect(v.precise).toBeNull();
    expect(v.phone).toBe(true);
  });

  it("računanje gotovo, a odgovora nema: ne traži mere koje je kupac već dao", () => {
    expect(missingView(null).lines).toEqual([
      "Za tvoje mere trenutno nemamo broj koji bi ti dobro stajao.",
    ]);
    expect(missingView("Bootcut").lines[0]).toMatch(/još nemamo izmerene brojeve/);
  });

  it("nema na stanju: broj ostaje isti", () => {
    const v = resultView(advice({ state: "OUT_OF_STOCK", inStock: false }), "Slim");
    expect(v.number).toBe("34");
    expect(v.lines).toEqual(["Tvoj broj je 34, ali ga u ovom modelu trenutno nema."]);
  });

  it("odgovor za kroj, bez osnove, ne izmišlja osnovu", () => {
    const { basis: _b, conflict: _c, ...rest } = advice({});
    expect(resultView(rest as SizeAdvice, "Slim").basis).toBeNull();
  });

  it("dok mere modela nisu proverene, piše da je procena", () => {
    for (const basis of BASES)
      expect(basisText({ basis, state: "ESTIMATE", verified: false })).toMatch(/procena/i);
    expect(basisText({ basis: "farmerke", state: "MATCH", verified: true })).toBe(
      "Po farmerkama koje si izmerio",
    );
  });
});

describe("unos", () => {
  it("kaže baš ono što nedostaje", () => {
    expect(whatToSet({ height: null, weight: null })).toMatch(/visinu i težinu/);
    expect(whatToSet({ height: null, weight: 80 })).toMatch(/samo visina/);
    expect(whatToSet({ height: 180, weight: null })).toMatch(/samo težina/);
    expect(confirmText("height", 180)).toBe("Visina mi je 180 cm");
    expect(confirmText("weight", 82)).toBe("Težina mi je 82 kg");
  });
});
