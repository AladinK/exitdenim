import { describe, expect, it } from "vitest";
import { releaseSpeed, restingPlace, withEdges } from "./tape";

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
