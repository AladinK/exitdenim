import { describe, expect, it } from "vitest";
import { allow, allowDistinct } from "./rate-limit.server";

describe("granica broja zahteva", () => {
  it("broji zahteve po ključu i kreće iznova posle isteka", () => {
    for (let i = 0; i < 3; i++) expect(allow("proba-a", 3, 1000, 0)).toBe(true);
    expect(allow("proba-a", 3, 1000, 500)).toBe(false);
    expect(allow("proba-b", 3, 1000, 500)).toBe(true);
    expect(allow("proba-a", 3, 1000, 1001)).toBe(true);
  });

  it("ponovljen isti unos ne troši granicu, a niz različitih je potroši", () => {
    for (let i = 0; i < 50; i++) expect(allowDistinct("proba", "44/30/", 2, 1000, 0)).toBe(true);
    expect(allowDistinct("proba", "44.5/30/", 2, 1000, 0)).toBe(true);
    expect(allowDistinct("proba", "45/30/", 2, 1000, 0)).toBe(false);
    // Već viđen unos radi i kad je granica potrošena; druga adresa ima svoju.
    expect(allowDistinct("proba", "44/30/", 2, 1000, 0)).toBe(true);
    expect(allowDistinct("proba-druga", "45/30/", 2, 1000, 0)).toBe(true);
    expect(allowDistinct("proba", "45/30/", 2, 1000, 1001)).toBe(true);
  });
});
