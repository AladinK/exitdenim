import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SIZE_STEPS } from "@/lib/size-calc";
import { SizeChart } from "./SizeChart";

const render = (props: { fit?: string | null; selected: string | null }) =>
  renderToStaticMarkup(createElement(SizeChart, { sizes: SIZE_STEPS, ...props }));

describe("SizeChart (prikaz na strani modela)", () => {
  it("Cropped: zatvorena tabela sa svim brojevima i merama sa lista", () => {
    const html = render({ fit: "Cropped", selected: null });
    expect(html).toContain("<details");
    expect(html).not.toContain("<details open");
    expect(html).toContain("Tabela mera");
    for (const label of ["Struk", "Kukovi", "Butina", "Koleno", "Donji obim", "Dužina"]) {
      expect(html).toContain(`>${label}<`);
    }
    // Broj 34: struk 44,2 × 2, kukovi 53 × 2, butina 31,4 × 2, dužina 72.
    expect(html).toContain(">88,4<");
    expect(html).toContain(">106<");
    expect(html).toContain(">62,8<");
    expect(html).toContain(">72<");
    // Broj 30 sa lista se ne prodaje.
    expect(html).not.toContain(">30<");
    expect(html).not.toContain("aria-current");
  });

  it("izabrani broj je istaknut", () => {
    const html = render({ fit: "Cropped", selected: "36" });
    expect(html.match(/aria-current="true"/g)).toHaveLength(1);
    expect(html).toMatch(/<tr aria-current="true"[^>]*><th scope="row"[^>]*>36</);
  });

  it("kroj bez lista mera ne prikazuje ništa", () => {
    expect(render({ fit: "Slim", selected: null })).toBe("");
    expect(render({ fit: null, selected: null })).toBe("");
  });
});
