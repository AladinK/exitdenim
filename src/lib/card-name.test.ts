import { describe, expect, it } from "vitest";
import { cardModel, cardName } from "@/lib/card-name";

const p = (name: string, color: string, fit: string, category = "jeans") => ({
  name,
  color,
  fit,
  category,
});

describe("kratak naziv na kartici", () => {
  it("boja i vrsta, pa kroj i šifra", () => {
    const m = p(
      "Srednje plave farmerke Regular ravna nogavica EXIT E-4005",
      "Srednje plava",
      "Relaxed",
    );
    expect(cardName(m)).toBe("Srednje plave farmerke");
    expect(cardModel(m)).toBe("Regular · E-4005");
  });
  it("neuredni nazivi iz kataloga", () => {
    const b = p("Bootcut Exit farmerica tamno plava 98%pamuk 2%elastin", "Tamno plava", "Bootcut");
    expect(cardName(b)).toBe("Tamno plave farmerke");
    expect(cardModel(b)).toBe("Bootcut");
    const c = p("Cropped Exit farmerica E-5011 98%cot", "Plava sa ispranim efektom", "Cropped");
    expect(cardName(c)).toBe("Isprane plave farmerke");
    expect(cardModel(c)).toBe("Cropped · E-5011");
  });
  it("chino i cargo", () => {
    expect(cardName(p("EX-201 Chino Beige", "Beige", "Slim", "chino"))).toBe("Bež chino pantalone");
    expect(cardModel(p("EX-301 Cargo Black", "Black", "Cargo", "cargo"))).toBe("EX-301");
  });
  it("bez boje ostaje naziv iz kataloga", () => {
    expect(cardName({ name: "Model X", color: null, category: "jeans" })).toBe("Model X");
  });
});
