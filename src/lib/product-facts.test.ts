import { describe, expect, it } from "vitest";
import { stretchPct, weightOz } from "./product-facts";

describe("činjenice iz podataka modela", () => {
  it("elastin iz sastava, kako god da je upisan", () => {
    expect(stretchPct("98% pamuk, 2% elastin")).toBe(2);
    expect(stretchPct("Denim, 98% pamuk 2% elastin")).toBe(2);
    expect(stretchPct("97% Cotton / 3% Elastane")).toBe(3);
    expect(stretchPct("100% Cotton Twill")).toBeNull();
    expect(stretchPct(null)).toBeNull();
  });
  it("težina samo kad je upisana u uncama", () => {
    expect(weightOz("12 oz")).toBe("12");
    expect(weightOz("9.5 oz")).toBe("9,5");
    expect(weightOz("Nije navedena")).toBeNull();
  });
});
