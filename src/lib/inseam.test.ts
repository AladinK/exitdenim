import { describe, expect, it } from "vitest";
import {
  formatCm,
  inseamFor,
  inseamSummary,
  inseamTable,
  modelCaption,
  parseInseamDraft,
  sameInseam,
} from "./inseam";

describe("dužina nogavice", () => {
  it("čita dužinu za veličinu i preskače prazno ili neispravno", () => {
    const inseam = { "31": 82, "32": "84", "33": "", "34": "abc", "36": 300 };
    expect(inseamFor(inseam, "31")).toBe(82);
    expect(inseamFor(inseam, "32")).toBe(84);
    expect(inseamFor(inseam, "33")).toBeNull();
    expect(inseamFor(inseam, "34")).toBeNull();
    expect(inseamFor(inseam, "36")).toBeNull();
    expect(inseamFor(null, "32")).toBeNull();
    expect(inseamFor([84], "0")).toBeNull();
  });

  it("tabela prati redosled veličina modela", () => {
    expect(inseamTable({ "34": 86, "32": 84 }, ["31", "32", "34"])).toEqual([
      { size: "32", cm: 84 },
      { size: "34", cm: 86 },
    ]);
    expect(inseamTable(null, ["31", "32"])).toEqual([]);
  });

  it("ista dužina u svim brojevima je jedan red", () => {
    expect(sameInseam([{ cm: 84 }, { cm: 84 }])).toBe(84);
    expect(sameInseam([{ cm: 84 }, { cm: 86 }])).toBeNull();
    expect(sameInseam([])).toBeNull();
    expect(inseamSummary([{ cm: 84 }, { cm: 84 }])).toBe("84 cm");
    expect(inseamSummary([{ cm: 82 }, { cm: 86 }])).toBe("82–86 cm, zavisi od broja");
    expect(inseamSummary([])).toBeNull();
  });

  it("pola centimetra se piše sa zarezom", () => {
    expect(inseamFor({ "32": 84.5 }, "32")).toBe(84.5);
    expect(formatCm(84.5)).toBe("84,5 cm");
  });

  it("polja iz administracije: prazno se izostavlja, pogrešno javlja broj", () => {
    expect(parseInseamDraft({ "31": "84", "32": " 84,5 ", "33": "" }, ["31", "32", "33"])).toEqual({
      value: { "31": 84, "32": 84.5 },
      error: null,
    });
    expect(parseInseamDraft({}, ["31"])).toEqual({ value: null, error: null });
    expect(parseInseamDraft({ "34": "8" }, ["34"]).error).toMatch(/broj 34/);
    // Veličina koje više nema u modelu se ne čuva.
    expect(parseInseamDraft({ "29": "80" }, ["31"]).value).toBeNull();
  });

  it("natpis o modelu samo kad je visina upisana", () => {
    expect(modelCaption(195)).toBe("Model na fotografijama je visok 195 cm.");
    expect(modelCaption(null)).toBeNull();
  });
});
