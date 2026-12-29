import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fitPhoto } from "@/lib/fit-photos";
import { COMFORT_FIRST } from "@/lib/merchandising";

describe("slike krojeva", () => {
  it("svaki kroj ima sve veličine slike na disku", () => {
    for (const fit of COMFORT_FIRST) {
      const photo = fitPhoto(fit);
      expect(photo, fit).not.toBeNull();
      for (const part of photo!.srcSet.split(", ")) {
        expect(existsSync(`public${part.split(" ")[0]}`), part).toBe(true);
      }
    }
  });
  it("nepoznat kroj nema sliku", () => expect(fitPhoto("Cargo")).toBeNull());
});
