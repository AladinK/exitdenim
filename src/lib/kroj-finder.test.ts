import { describe, expect, it } from "vitest";
import { finderFits, fitsFromLabel, sizeFromWaist, waistFromEu } from "./kroj-finder";

const ALL = ["Slim", "Regular Slim", "Relaxed", "Bootcut", "Cropped"];

describe("krojevi u biraču", () => {
  it("ne gura uske krojeve: prosečna građa dobija krojeve sa mestom u butini", () => {
    const fits = finderFits({ height: 190, thighs: "prosecne", pref: "usko" }, ALL).map(
      (f) => f.fit,
    );
    expect(fits[0]).toBe("Regular Slim");
    expect(fits[1]).toBe("Relaxed");
  });

  it("jače butine nikad ne dobijaju Slim", () => {
    for (const pref of ["usko", "komotno"] as const) {
      const fits = finderFits({ height: 192, thighs: "jace", pref }, ALL).map((f) => f.fit);
      expect(fits).not.toContain("Slim");
      expect(fits[0]).toBe("Regular Slim");
    }
  });

  it("Slim je prvi samo kome su butine uže i voli uže", () => {
    expect(finderFits({ height: 190, thighs: "uze", pref: "usko" }, ALL)[0].fit).toBe("Slim");
    expect(finderFits({ height: 190, thighs: "uze", pref: "komotno" }, ALL)[0].fit).toBe(
      "Regular Slim",
    );
  });

  it("ispod 185 cm prvi je Cropped (pravilo vlasnika o dužini), od 185 nije", () => {
    expect(finderFits({ height: 178, thighs: "prosecne", pref: "usko" }, ALL)[0].fit).toBe(
      "Cropped",
    );
    expect(
      finderFits({ height: 185, thighs: "prosecne", pref: "usko" }, ALL).map((f) => f.fit),
    ).not.toContain("Cropped");
  });

  it("nudi samo krojeve koje imamo, najviše tri, svaki sa opisom", () => {
    const fits = finderFits({ height: 170, thighs: "prosecne", pref: "komotno" }, [
      "Relaxed",
      "Slim",
    ]);
    expect(fits.map((f) => f.fit)).toEqual(["Relaxed"]);
    const three = finderFits({ height: 170, thighs: "prosecne", pref: "usko" }, ALL);
    expect(three).toHaveLength(3);
    for (const f of three) expect(f.why.length).toBeGreaterThan(5);
  });

  it("opisi krojeva ne obećavaju dužinu svima i ne pominju centimetre nogavice", () => {
    for (const f of finderFits({ height: 170, thighs: "prosecne", pref: "usko" }, ALL)) {
      expect(f.why).not.toMatch(/svima|svakom|uvek/i);
    }
  });
});

describe("broj sa etikete", () => {
  it("naš broj ostaje isti", () => {
    expect(sizeFromWaist(34)).toEqual({ size: "34", alt: null, note: null });
    expect(sizeFromWaist(31)?.size).toBe("31");
  });

  it("između dva naša broja: veći, a manji kao druga mogućnost", () => {
    expect(sizeFromWaist(35)).toMatchObject({ size: "36", alt: "34" });
    expect(sizeFromWaist(37)).toMatchObject({ size: "38", alt: "36" });
    expect(sizeFromWaist(39)).toMatchObject({ size: "40", alt: "38" });
    expect(sizeFromWaist(35)?.note).toContain("36");
  });

  it("ispod i iznad raspona kaže najmanji, odnosno najveći broj", () => {
    expect(sizeFromWaist(29)).toMatchObject({ size: "31" });
    expect(sizeFromWaist(44)).toMatchObject({ size: "40" });
    expect(sizeFromWaist(29)?.note).toContain("31");
  });

  it("besmislen broj odbija", () => {
    expect(sizeFromWaist(12)).toBeNull();
    expect(sizeFromWaist(Number.NaN)).toBeNull();
    expect(sizeFromWaist(60)).toBeNull();
  });

  it("evropski broj: 48 je W32, 50 je W34", () => {
    expect(waistFromEu(48)).toBe(32);
    expect(waistFromEu(50)).toBe(34);
  });
});

describe("kroj po etiketi i testu čučnja", () => {
  it("kad ga farmerke ne stežu, ostaje kroj koji već nosi", () => {
    expect(fitsFromLabel("Slim", false, ALL)[0].fit).toBe("Slim");
    expect(fitsFromLabel("Relaxed", false, ALL)[0].fit).toBe("Relaxed");
  });

  it("kad stežu u butini, prvi je kroj sa više mesta, nikad isti uski", () => {
    const fits = fitsFromLabel("Slim", true, ALL).map((f) => f.fit);
    expect(fits[0]).toBe("Regular Slim");
    expect(fits).not.toContain("Slim");
    expect(fitsFromLabel("Regular Slim", true, ALL)[0].fit).toBe("Relaxed");
  });

  it("bez kroja sa etikete kreće od krojeva sa mestom u butini", () => {
    expect(fitsFromLabel(null, false, ALL).map((f) => f.fit)).toEqual([
      "Regular Slim",
      "Relaxed",
      "Slim",
    ]);
    expect(fitsFromLabel(null, true, ALL)[0].fit).toBe("Regular Slim");
  });

  it("nudi samo krojeve koje imamo", () => {
    expect(fitsFromLabel("Bootcut", false, ["Regular Slim"]).map((f) => f.fit)).toEqual([
      "Regular Slim",
    ]);
  });
});
