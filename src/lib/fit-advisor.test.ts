import { describe, expect, it } from "vitest";
import {
  FIT_ADVISOR,
  adviseFits,
  adviseSize,
  storeBody,
  hemOffsetForDrawing,
  lengthBand,
  parseStoredBody,
  stepForWaist,
  verdictFor,
  type Body,
} from "./fit-advisor";

const body = (b: Partial<Body> = {}): Body => ({
  height: 182,
  weight: 94,
  tummy: "prosecan",
  thighs: "prosecne",
  pref: "usko",
  waistCm: null,
  ...b,
});
const JEANS_FITS = ["Slim", "Regular Slim", "Relaxed", "Bootcut", "Cropped"];

describe("dužina po visini (pravilo vlasnika)", () => {
  it("ispod 185 Cropped, 185–189 duža nogavica, od 190 sve", () => {
    expect(lengthBand(150)).toBe("cropped");
    expect(lengthBand(184)).toBe("cropped");
    expect(lengthBand(185)).toBe("duze");
    expect(lengthBand(189)).toBe("duze");
    expect(lengthBand(190)).toBe("sve");
    expect(lengthBand(FIT_ADVISOR.modelHeight)).toBe("sve");
  });
});

describe("broj", () => {
  it("zadržava vlasnikovo pravilo: 180–185 cm, 94 kg → 34 uže, 36 komotnije", () => {
    expect(adviseSize(body()).size).toBe("34");
    expect(adviseSize(body({ pref: "komotno" })).size).toBe("36");
  });

  it("vlasnikov primer: 175 cm, 78 kg, jače noge → Cropped 36 komforno, 34 knap", () => {
    const b = body({ height: 175, weight: 78, thighs: "jace" });
    expect(adviseSize({ ...b, pref: "komotno" }, undefined, "Cropped").ideal).toBe("36");
    expect(adviseSize({ ...b, pref: "usko" }, undefined, "Cropped").ideal).toBe("34");
  });

  it("izraženiji stomak podiže broj za jedan korak", () => {
    expect(adviseSize(body({ tummy: "izrazen" })).size).toBe("36");
    expect(adviseSize(body({ tummy: "ravan" })).size).toBe("34");
  });

  it("obim struka ima prednost: Levi's W je obim u inčima", () => {
    expect(stepForWaist(86)).toBe(3); // 33,9 in → 34
    expect(adviseSize(body({ waistCm: 86, weight: 60 }))).toEqual({
      size: "34",
      ideal: "34",
      basis: "struk",
    });
    expect(adviseSize(body({ waistCm: 70 })).ideal).toBe("31");
    expect(adviseSize(body({ waistCm: 125 })).ideal).toBe("40");
    // Na pola puta između 34 i 36 bira veći.
    expect(adviseSize(body({ waistCm: 35 * 2.54 })).ideal).toBe("36");
  });

  it("broj kog nema daje sledeći veći sa stanja", () => {
    expect(adviseSize(body(), ["33", "36"]).size).toBe("36");
    expect(adviseSize(body(), ["31"]).size).toBeNull();
  });
});

describe("kroj", () => {
  it("ispod 185 cm Cropped je prvi", () => {
    expect(adviseFits(body({ height: 176 }), JEANS_FITS)[0].fit).toBe("Cropped");
    expect(adviseFits(body({ height: 186 }), JEANS_FITS).map((f) => f.fit)).not.toContain(
      "Cropped",
    );
  });

  it("jače butine: Regular Slim i Relaxed, uže: Slim", () => {
    expect(adviseFits(body({ height: 192, thighs: "jace" }), JEANS_FITS).map((f) => f.fit)).toEqual(
      ["Regular Slim", "Relaxed", "Bootcut"],
    );
    expect(adviseFits(body({ height: 192, thighs: "uze" }), JEANS_FITS)[0].fit).toBe("Slim");
  });

  it("predlaže samo krojeve koje imamo, najviše tri", () => {
    expect(adviseFits(body({ height: 170 }), ["Slim"]).map((f) => f.fit)).toEqual(["Slim"]);
    expect(adviseFits(body({ height: 170 }), JEANS_FITS)).toHaveLength(3);
    expect(adviseFits(body(), [])).toEqual([]);
  });
});

describe("ovaj model", () => {
  const slim = { category: "jeans", fit: "Slim" };
  const cropped = { category: "jeans", fit: "Cropped" };

  it("niži kupac na dugom kroju dobija Cropped", () => {
    const v = verdictFor(body({ height: 175 }), slim, true);
    expect(v?.tone).toBe("other");
    expect(v?.suggest).toBe("Cropped");
  });

  it("bez Cropped modela na stanju samo napomena o dužini", () => {
    expect(verdictFor(body({ height: 175 }), slim, false)?.tone).toBe("note");
    expect(verdictFor(body({ height: 175 }), slim, true)?.text).toMatch(/savršenu dužinu/);
  });

  it("185–189 napomena, od 190 odgovara", () => {
    expect(verdictFor(body({ height: 187 }), slim, true)?.tone).toBe("note");
    expect(verdictFor(body({ height: 193 }), slim, true)?.tone).toBe("ok");
  });

  it("Cropped: savršen ispod 185, iznad je namerno kraći", () => {
    expect(verdictFor(body({ height: 178 }), cropped, true)?.tone).toBe("ok");
    expect(verdictFor(body({ height: 192 }), cropped, true)?.text).toMatch(/iznad članka/);
  });

  it("jače butine na Slim kroju: Regular Slim", () => {
    expect(verdictFor(body({ height: 192, thighs: "jace" }), slim, true)?.suggest).toBe(
      "Regular Slim",
    );
  });

  it("chino i cargo nemaju pravilo o dužini", () => {
    expect(verdictFor(body({ height: 170 }), { category: "chino", fit: "Slim" }, true)).toBeNull();
    expect(verdictFor(body({ height: 170 }), { category: "cargo", fit: "Cargo" }, true)).toBeNull();
  });
});

describe("crtež i pamćenje", () => {
  it("duga nogavica je duža na nižem kupcu, Cropped kraća na visokom", () => {
    expect(hemOffsetForDrawing(175, "Slim")).toBeGreaterThan(5);
    expect(Math.abs(hemOffsetForDrawing(192, "Slim"))).toBeLessThan(1);
    expect(hemOffsetForDrawing(195, "Cropped")).toBeLessThan(-5);
  });

  it("polazi od komotnijeg broja; „uže“ važi samo kad ga je kupac sam izabrao", () => {
    const old = parseStoredBody(JSON.stringify({ height: 182, weight: 94, pref: "usko" }))!;
    expect(adviseSize(old).ideal).toBe("36");
    expect(parseStoredBody(storeBody({ ...old, pref: "usko" }))!.pref).toBe("usko");
  });

  it("čita sačuvan unos i odbacuje neispravan", () => {
    expect(
      parseStoredBody(
        JSON.stringify({
          height: 178,
          weight: 80,
          tummy: "ravan",
          thighs: "jace",
          pref: "komotno",
        }),
      ),
    ).toEqual({
      height: 178,
      weight: 80,
      tummy: "ravan",
      thighs: "jace",
      pref: "komotno",
      waistCm: null,
    });
    expect(parseStoredBody(JSON.stringify({ height: 300, weight: 80 }))).toBeNull();
    expect(parseStoredBody("{")).toBeNull();
    expect(parseStoredBody(null)).toBeNull();
    expect(parseStoredBody(JSON.stringify({ height: 180, weight: 80, tummy: "x" }))?.tummy).toBe(
      "prosecan",
    );
  });
});
