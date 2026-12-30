import { describe, expect, it } from "vitest";
import {
  COLUMNS,
  decodeCsv,
  previewCsv,
  readCsv,
  rowsToSave,
  safeText,
  toCsv,
} from "./garment-csv";
import {
  draftOf,
  draftValue,
  emptyRow,
  findGaps,
  growthProblems,
  isDirty,
  overrideFrom,
  parseDate,
  parseNum,
  patternLabel,
  patternOf,
  readDraft,
  rowProblems,
  todayInSerbia,
  toInput,
  type GarmentInput,
  type MeasuredProduct,
} from "./garment-rows";
import type { GarmentRow } from "./types";

// Svi brojevi su izmišljeni i namerno okrugli; nemaju veze sa našim krojevima.
const TODAY = "2026-12-30";
const SIZES = ["31", "32", "33"];
const product = (sku: string, over: Partial<MeasuredProduct> = {}): MeasuredProduct => ({
  id: `id-${sku}`,
  sku,
  name: `Proba ${sku}`,
  category: "jeans",
  fit: "Relaxed",
  sizes: SIZES,
  active: true,
  fabric: "98% pamuk, 2% elastin",
  ...over,
});
const PRODUCTS = [
  product("PR-1"),
  product("PR-2"),
  product("CH-1", { category: "chino", fit: "Slim" }),
];
const row = (size: string, over: Partial<GarmentRow> = {}): GarmentRow => {
  const i = Number(size) - 30;
  return {
    ...emptyRow({ pattern_id: "Relaxed" }, size),
    id: `r-${size}`,
    sku: null,
    updated_at: null,
    waist_flat: 30 + i,
    hip: 50 + i,
    thigh: 20 + i,
    front_rise: 20,
    inseam: 70,
    status: "tehnicki-list",
    tolerance_cm: 1,
    ...over,
  };
};
const ROWS = SIZES.map((s) => row(s));
const preview = (csv: string, rows = ROWS) => previewCsv(csv, PRODUCTS, rows, TODAY);
const errors = (csv: string, rows = ROWS) =>
  preview(csv, rows).rows.flatMap((r) =>
    r.problems.filter((p) => p.level === "greska").map((p) => `${r.line}|${p.column}|${p.text}`),
  );

describe("krojevi", () => {
  it("chino i cargo ne nasleđuju kroj farmerki", () => {
    expect(patternOf({ category: "jeans", fit: "Slim" })).toBe("Slim");
    expect(patternOf({ category: "chino", fit: "Slim" })).toBe("Chino Slim");
    expect(patternOf({ category: "cargo", fit: "Cargo" })).toBe("Cargo");
    expect(patternOf({ category: "cargo", fit: "Relaxed" })).toBe("Cargo Relaxed");
  });
  it("Relaxed se svuda piše Regular", () => {
    expect(patternLabel("Relaxed")).toBe("Regular");
    expect(patternLabel("Cargo Relaxed")).toBe("Cargo Regular");
    expect(patternLabel("Regular Slim")).toBe("Regular Slim");
  });
  it("izuzetak uzima mere kroja, ali nikad „provereno“, datum i seriju", () => {
    const pattern = row("32", { status: "provereno", measured_at: "2026-12-01", batch: "A" });
    const own = overrideFrom(pattern, PRODUCTS[0], "32");
    expect(own).toMatchObject({
      product_id: "id-PR-1",
      pattern_id: "Relaxed",
      waist_flat: 32,
      status: "procena",
      measured_at: null,
      batch: null,
      composition: "98% pamuk, 2% elastin",
    });
  });
});

describe("brojevi i datumi", () => {
  it("prima zarez, tačku i jedinicu", () => {
    expect(parseNum("43,5")).toBe(43.5);
    expect(parseNum(" 43.25 cm ")).toBe(43.25);
    expect(parseNum("")).toBeNull();
    expect(parseNum("43,5,1")).toBeUndefined();
    expect(parseNum("-4")).toBeUndefined();
    expect(parseNum("12.maj")).toBeUndefined();
  });
  it("čita naš zapis datuma i odbija nepostojeći dan", () => {
    expect(parseDate("5.1.2026.")).toBe("2026-01-05");
    expect(parseDate("29.12.26")).toBe("2026-12-29");
    expect(parseDate("2026-12-29")).toBe("2026-12-29");
    expect(parseDate("31.2.2026.")).toBeUndefined();
  });
  it("današnji dan ide po našem vremenu", () => {
    expect(todayInSerbia(new Date("2026-12-30T23:30:00Z"))).toBe("2026-12-31");
  });
});

describe("provera reda", () => {
  const problems = (over: Partial<GarmentInput>) =>
    rowProblems({ ...toInput(row("32")), ...over }, TODAY);
  it("ispravan red nema primedbi", () => expect(problems({})).toEqual([]));
  it("prepoznaje upisan obim", () =>
    expect(problems({ waist_flat: 86 })[0].text).toContain("liči na obim"));
  it("pojas: rastegnut ≥ opušten ≥ ravno", () => {
    expect(problems({ waist_relaxed: 31 })[0].field).toBe("waist_relaxed");
    expect(problems({ waist_relaxed: 33, waist_stretched: 32.5 })[0].field).toBe("waist_stretched");
    expect(problems({ waist_stretched: 31 })[0].field).toBe("waist_stretched");
    expect(problems({ waist_relaxed: 32, waist_stretched: 34 })).toEqual([]);
  });
  it("„provereno“ traži datum koji nije u budućnosti", () => {
    expect(problems({ status: "provereno" })[0].level).toBe("greska");
    expect(problems({ status: "provereno", measured_at: "2026-12-31" })[0].text).toContain(
      "budućnosti",
    );
    expect(problems({ status: "provereno", measured_at: TODAY })).toEqual([]);
  });
  it("prazan red je greška, a nepotpun upozorenje", () => {
    expect(rowProblems(emptyRow({ pattern_id: "Slim" }, "32"), TODAY)[0].level).toBe("greska");
    expect(problems({ thigh: null })).toMatchObject([{ level: "upozorenje" }]);
  });
  it("izuzetak ono što nema uzima od kroja, pa zbog toga nije nepotpun", () => {
    const own = { ...emptyRow({ pattern_id: "Relaxed", product: PRODUCTS[0] }, "32"), thigh: 25 };
    expect(rowProblems(own, TODAY)).toHaveLength(1);
    expect(rowProblems(own, TODAY, toInput(row("32")))).toEqual([]);
    expect(preview("SKU;Broj;Butina\nPR-1;32;25").rows[0].problems).toEqual([]);
  });
  it("veći broj mora da ima veću meru", () => {
    const list = [row("31"), row("32", { thigh: 20.5 }), row("33")].map(toInput);
    expect(growthProblems(list)).toMatchObject([
      { size: "32", problem: { field: "thigh", level: "upozorenje" } },
    ]);
    expect(growthProblems(ROWS.map(toInput))).toEqual([]);
  });
});

describe("izvoz", () => {
  const csv = toCsv(PRODUCTS, [
    ...ROWS,
    row("32", { id: "o", product_id: "id-PR-2", sku: "PR-2", thigh: 25.5, batch: "=1+1" }),
  ]);
  const lines = csv.split("\r\n");
  it("ide pravo u srpski Excel", () => {
    expect(csv.startsWith("\ufeff")).toBe(true);
    expect(lines[0].replace("\ufeff", "").split(";")).toEqual(COLUMNS.map((c) => c.header));
    expect(lines.at(-2)).toContain("25,5");
    expect(csv).not.toContain("Relaxed");
  });
  it("krojevi bez mera dobijaju prazne redove za merenje", () => {
    expect(lines.filter((l) => l.includes("Chino Slim"))).toHaveLength(3);
  });
  it("tekst nikad nije formula, a uvoz ga vraća kakav je bio", () => {
    expect(csv).toContain("'=1+1");
    for (const s of ["=A1", "+1", "-1", "@SUM(A1)", " =A1", "\t=A1", "＝A1"])
      expect(safeText(s)[0]).toBe("'");
    expect(safeText("98% pamuk")).toBe("98% pamuk");
    const back = previewCsv(
      csv,
      PRODUCTS,
      [...ROWS, row("32", { product_id: "id-PR-2", batch: "=1+1", thigh: 25.5 })],
      TODAY,
    );
    expect(back.counts).toEqual({ novo: 0, izmena: 0, isto: 4, greska: 0 });
    expect(back.blank).toBe(3);
    expect(back.notes).toEqual([]);
    expect(rowsToSave(back)).toEqual([]);
  });
});

describe("čitanje fajla", () => {
  it("prima tačku-zarez, zarez i tab, sa navodnicima", () => {
    expect(readCsv('a;b\n"1;""2""";3').cells).toEqual([
      ["a", "b"],
      ['1;"2"', "3"],
    ]);
    expect(readCsv('a,b\r\n"1,5",3\r\n').cells).toEqual([
      ["a", "b"],
      ["1,5", "3"],
    ]);
    expect(readCsv("sep=;\r\na\tb\r1\t2").cells).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
    expect(readCsv('a;b\n"1;2').error).toContain("navodnik");
  });
  it("prima fajl koji je Excel sačuvao kao Windows-1250 ili UTF-16", () => {
    expect(decodeCsv(new Uint8Array([0x44, 0x75, 0x9e, 0x69, 0x6e, 0x61]))).toBe("Dužina");
    expect(decodeCsv(new Uint8Array([0xff, 0xfe, 0x7e, 0x01])).replace("\ufeff", "")).toBe("ž");
    expect(decodeCsv(new TextEncoder().encode("Dužina"))).toBe("Dužina");
  });
});

describe("pregled uvoza", () => {
  it("razvrstava nove, izmenjene i iste redove", () => {
    const p = preview(
      [
        "SKU;Kroj;Broj;Pojas ravno (cm);Butina (cm)",
        ";Regular;31;31;21",
        ";relaxed;32;32;22,5",
        "pr-1;;33;33;24",
      ].join("\n"),
    );
    expect(p.rows.map((r) => r.kind)).toEqual(["isto", "izmena", "novo"]);
    expect(p.rows[1].changes).toEqual([{ field: "thigh", from: "22", to: "22,5" }]);
    expect(p.rows[2].title).toBe("PR-1 Proba PR-1");
    const saved = rowsToSave(p);
    expect(saved).toHaveLength(2);
    // Kolone kojih nema u fajlu ne diraju postojeće mere.
    expect(saved[0]).toMatchObject({ hip: 52, inseam: 70, status: "tehnicki-list" });
    expect(saved[1]).toMatchObject({ product_id: "id-PR-1", pattern_id: "Relaxed", hip: null });
  });
  it("prazna ćelija u postojećoj koloni briše meru i to se vidi", () => {
    const p = preview("Kroj;Broj;Pojas ravno;Butina\nRegular;31;31;");
    expect(p.rows[0].changes).toEqual([{ field: "thigh", from: "21", to: "" }]);
  });
  it("prijavljuje grešku sa redom i kolonom", () => {
    expect(
      errors(
        [
          "SKU;Kroj;Broj;Pojas ravno (cm);Butina (cm);Status",
          "NEMA;;31;31;21;",
          ";Baggy;31;31;21;",
          ";Regular;44;31;21;",
          ";Regular;31;12.maj;21;",
          ";Regular;32;86;22;",
          ";Regular;33;33;23;Sigurno",
          "CH-1;Regular;31;31;21;",
          ";;31;31;21;",
        ].join("\n"),
      ).map((e) => e.split("|").slice(0, 2).join("|")),
    ).toEqual([
      "2|SKU",
      "3|Kroj",
      "4|Broj",
      "5|Pojas ravno (cm)",
      "6|Pojas ravno (cm)",
      "7|Status",
      "8|Kroj",
      "9|Kroj",
    ]);
    expect(errors("Kroj;Broj;Pojas ravno\nRegular;31;12.maj")[0]).toContain("pretvorio u datum");
    expect(errors("Kroj;Broj;Pojas ravno\nRegular;31;abc")[0]).not.toContain("datum");
  });
  it("isti red dva puta: ne upisuje nijedan", () => {
    const p = preview("Kroj;Broj;Pojas ravno\nRegular;31;31\nRegular;32;32\nRelaxed;31;31,5");
    expect(p.rows.map((r) => r.kind)).toEqual(["greska", "isto", "greska"]);
    expect(p.rows[0].problems.at(-1)?.text).toContain("u redu 4");
    expect(p.rows[2].problems.at(-1)?.text).toContain("u redu 2");
    expect(rowsToSave(p)).toEqual([]);
  });
  it("red sa greškom se ne upisuje ni delimično", () => {
    const p = preview("Kroj;Broj;Pojas ravno;Butina\nRegular;31;30,5;999");
    expect(p.rows[0]).toMatchObject({ kind: "greska", row: null });
  });
  it("prazan red ne briše postojeće mere", () => {
    expect(errors("Kroj;Broj;Pojas ravno;Butina;Status\nRegular;31;;;Procena")[0]).toContain(
      "Red je prazan",
    );
  });
  it("upozorava kad mere ne rastu i kad proveren red gubi potvrdu", () => {
    const p = preview("Kroj;Broj;Butina\nRegular;32;25");
    expect(p.rows[0].kind).toBe("izmena");
    expect(p.rows[0].problems.map((x) => x.level)).toEqual(["upozorenje"]);
    // I kad je u fajlu nepromenjen red onaj koji sada zaostaje.
    const both = preview("Kroj;Broj;Butina\nRegular;32;25\nRegular;33;23");
    expect(both.rows.map((r) => r.kind)).toEqual(["izmena", "isto"]);
    expect(both.rows[0].problems[0].text).toContain("broj 33");
    const ok = [row("31", { status: "provereno", measured_at: "2026-12-01" })];
    const q = preview("Kroj;Broj;Status;Datum merenja\nRegular;31;Procena;1.12.2026.", ok);
    expect(q.rows[0].problems[0]).toMatchObject({ level: "upozorenje", column: "Status" });
  });
  it("zarez između kolona i decimalni zarez bez navodnika je jasna greška", () => {
    expect(errors("Kroj,Broj,Pojas ravno,Butina\nRegular,31,31,5,21")[0]).toContain("više kolona");
    expect(errors('Kroj,Broj,Pojas ravno,Butina\nRegular,31,"31,5",21')).toEqual([]);
  });
  it("bez naziva kolona ili sa duplom kolonom fajl se ne čita", () => {
    expect(preview("1;2;3\n4;5;6").error).toContain("Prvi red");
    expect(preview("Kroj;Broj;Butina;Butina (cm)\nRegular;31;1;2").error).toContain("dva puta");
    expect(preview("").error).toBe("Fajl je prazan.");
    expect(preview("Kroj;Broj;Butina;Beleška\nRegular;31;21;x").notes[0]).toContain("Beleška");
  });
});

describe("šta nedostaje", () => {
  it("prvo krojevi bez mera, zatim neprovereno i nepotpuno", () => {
    const gaps = findGaps(PRODUCTS, [row("31"), row("32", { thigh: null })]);
    expect(gaps.map((g) => g.pattern)).toEqual(["Chino Slim", "Relaxed"]);
    expect(gaps[0].missing).toEqual(SIZES);
    expect(gaps[1]).toMatchObject({
      models: 2,
      missing: ["33"],
      incomplete: [{ size: "32", fields: ["thigh"] }],
      unverified: ["31", "32"],
      onPattern: 2,
    });
  });
  it("model sa svojim proverenim merama ne traži mere kroja", () => {
    const own = SIZES.map((s) =>
      row(s, {
        product_id: "id-CH-1",
        pattern_id: "Chino Slim",
        status: "provereno",
        measured_at: "2026-12-01",
      }),
    );
    const all = ROWS.map((r) => ({
      ...r,
      status: "provereno" as const,
      measured_at: "2026-12-01",
    }));
    expect(findGaps(PRODUCTS, [...all, ...own])).toEqual([]);
  });
  it("povučeni modeli se ne broje", () => {
    expect(findGaps([product("PR-9", { active: false })], [])).toEqual([]);
  });
});

describe("unos u tabeli", () => {
  const saved = draftOf(toInput(row("32")), false);
  it("isto upisano na drugi način nije izmena", () => {
    expect(isDirty(saved)).toBe(false);
    expect(isDirty({ ...saved, values: { thigh: "22,00" } })).toBe(false);
    expect(isDirty({ ...saved, values: { thigh: "22,5" } })).toBe(true);
  });
  it("neispravan broj ostaje na ekranu i ne menja red", () => {
    const d = { ...saved, values: { thigh: "22,5,1" } };
    const { row: read, problems } = readDraft(d, TODAY);
    expect(draftValue(d, "thigh")).toBe("22,5,1");
    expect(read.thigh).toBe(22);
    expect(problems).toMatchObject([{ field: "thigh", level: "greska" }]);
    expect(isDirty(d)).toBe(true);
  });
  it("prazno polje briše meru, a prepisan izuzetak čeka čuvanje", () => {
    expect(readDraft({ ...saved, values: { knee: "", hip: " " } }, TODAY).row.hip).toBeNull();
    expect(isDirty(draftOf(overrideFrom(row("32"), PRODUCTS[0], "32"), true))).toBe(true);
    expect(isDirty(draftOf(emptyRow({ pattern_id: "Slim" }, "32"), true))).toBe(false);
  });
});
