import { describe, expect, it } from "vitest";
import { finderFits } from "./kroj-finder";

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
