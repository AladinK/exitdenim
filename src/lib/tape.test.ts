import { describe, expect, it } from "vitest";
import {
  pxPerUnit,
  readNumber,
  releaseSpeed,
  restingPlace,
  showNumber,
  snapTo,
  typedText,
  withEdges,
} from "./tape";

describe("krojački metar", () => {
  it("ko zastane pa podigne prst, dobija baš taj broj", () => {
    const samples = [
      { t: 0, x: 100 },
      { t: 40, x: 60 },
      { t: 60, x: 58 },
    ];
    expect(releaseSpeed(samples, 180)).toBe(0);
    expect(restingPlace(82.3, 0, 50, 140)).toBe(82);
  });

  it("sitno pomeranje pri podizanju prsta ne menja broj", () => {
    const samples = [
      { t: 0, x: 100 },
      { t: 30, x: 98 },
      { t: 60, x: 97 },
    ];
    expect(releaseSpeed(samples, 65)).toBe(0);
  });

  it("zamah ulevo vodi ka većem broju i staje na crtici, u granicama", () => {
    const samples = [
      { t: 0, x: 200 },
      { t: 30, x: 150 },
      { t: 60, x: 100 },
    ];
    const speed = releaseSpeed(samples, 62);
    expect(speed).toBeLessThan(0);
    const stop = restingPlace(90.4, speed, 50, 140);
    expect(stop).toBeGreaterThan(100);
    expect(Number.isInteger(stop)).toBe(true);
    expect(restingPlace(138, speed * 5, 50, 140)).toBe(140);
  });

  it("preko kraja ide teže", () => {
    expect(withEdges(148, 150, 210)).toBeGreaterThan(148);
    expect(withEdges(100, 150, 210)).toBe(146);
    expect(withEdges(180, 150, 210)).toBe(180);
  });
});

describe("metar sa korakom od 0,5 cm (farmerke na stolu)", () => {
  it("staje na najbližoj polovini, nikad između", () => {
    expect(restingPlace(44.3, 0, 34, 62, 0.5)).toBe(44.5);
    expect(restingPlace(44.2, 0, 34, 62, 0.5)).toBe(44);
    for (let pos = 33; pos < 63; pos += 0.07) {
      const stop = restingPlace(pos, 0, 34, 62, 0.5);
      expect(Number.isInteger(stop * 2)).toBe(true);
      expect(stop).toBeGreaterThanOrEqual(34);
      expect(stop).toBeLessThanOrEqual(62);
    }
  });

  it("crtica je ista širina kao kod visine, pa isti zamah preskoči isti broj crtica", () => {
    expect(pxPerUnit(0.5)).toBe(20);
    expect(pxPerUnit()).toBe(10);
    const speed = -0.6;
    const cm = restingPlace(180, speed, 150, 210) - 180;
    const half = (restingPlace(44, speed, 34, 62, 0.5) - 44) / 0.5;
    expect(half).toBe(cm);
  });

  it("preko kraja ide najviše četiri crtice", () => {
    expect(withEdges(10, 34, 62, 0.5)).toBe(32);
    expect(withEdges(90, 34, 62, 0.5)).toBe(64);
  });
});

describe("kucanje mere", () => {
  it("zarez i tačka su isto, a prikaz je uvek sa zarezom", () => {
    expect(readNumber("44,5")).toBe(44.5);
    expect(readNumber("44.5")).toBe(44.5);
    expect(readNumber("44,")).toBe(44);
    expect(readNumber("")).toBeNull();
    expect(readNumber(",")).toBeNull();
    expect(showNumber(44.5)).toBe("44,5");
    expect(showNumber(44)).toBe("44");
    expect(snapTo(44.3, 0.5)).toBe(44.5);
  });

  it("u polju ostaju samo cifre i jedna decimala", () => {
    expect(typedText("18a0cm")).toBe("180");
    expect(typedText("44.5")).toBe("445");
    expect(typedText("44.57", 0.5)).toBe("44,5");
    expect(typedText("44,", 0.5)).toBe("44,");
    expect(typedText("4,4,5", 0.5)).toBe("4,4");
  });
});
