import { describe, expect, it } from "vitest";
import {
  absoluteUrl,
  canResize,
  GALLERY_WIDTHS,
  IMAGE_WIDTHS,
  imageSrcSet,
  parseImageRequest,
  publicImageUrl,
  resizedImageUrl,
} from "./image-urls";

describe("stalne adrese fotografija", () => {
  it("putanju iz skladišta pretvara u adresu sajta", () => {
    expect(publicImageUrl("products/slim-e-3017-1791913452406-e8bul.webp", "p")).toBe(
      "/img/p/products/slim-e-3017-1791913452406-e8bul.webp",
    );
    expect(publicImageUrl("home/hero-1783271825738.webp", "s")).toBe(
      "/img/s/home/hero-1783271825738.webp",
    );
  });

  it("pune adrese, /media/ i prazne vrednosti ostavlja kakve jesu", () => {
    expect(publicImageUrl("https://cdn.example.com/a.webp", "p")).toBe("https://cdn.example.com/a.webp");
    expect(publicImageUrl("/media/exit-logo.webp", "s")).toBe("/media/exit-logo.webp");
    expect(publicImageUrl(null, "p")).toBeNull();
    expect(publicImageUrl("", "p")).toBeNull();
  });

  it("pravi apsolutni URL za pretraživače", () => {
    expect(absoluteUrl("/img/p/products/a.webp", "https://www.exit.fashion")).toBe(
      "https://www.exit.fashion/img/p/products/a.webp",
    );
    expect(absoluteUrl("https://x.rs/a.webp", "https://www.exit.fashion")).toBe("https://x.rs/a.webp");
    expect(absoluteUrl("products/a.webp", "https://www.exit.fashion")).toBeNull();
  });

  it("adresa sa sajta vodi nazad na isti fajl u skladištu", () => {
    const path = "products/čista farmerka 1.webp";
    const url = publicImageUrl(path, "p");
    expect(parseImageRequest(url.slice("/img/".length))).toEqual({
      bucket: "product-images",
      path,
      contentType: "image/webp",
    });
    expect(parseImageRequest("s/home/hero.JPG")).toEqual({
      bucket: "site-assets",
      path: "home/hero.JPG",
      contentType: "image/jpeg",
    });
  });

  it("odbija skokove u druge foldere, nepoznate bucket-e i fajlove koji nisu slike", () => {
    expect(parseImageRequest("p/../secret.webp")).toBeNull();
    expect(parseImageRequest("p/products/%2e%2e/secret.webp")).toBeNull();
    expect(parseImageRequest("p//a.webp")).toBeNull();
    expect(parseImageRequest("x/products/a.webp")).toBeNull();
    expect(parseImageRequest("p/products/a.svg")).toBeNull();
    expect(parseImageRequest("p/products/a.html")).toBeNull();
    expect(parseImageRequest("p/products/a%5Cb.webp")).toBeNull();
    expect(parseImageRequest("p")).toBeNull();
    expect(parseImageRequest("p/%E0%A4%A.webp")).toBeNull();
  });
});

describe("smanjene verzije fotografija", () => {
  it("prave se samo za naše slike i samo kad je smanjivanje uključeno", () => {
    expect(resizedImageUrl("/img/p/products/a.webp", 828, 75, true)).toBe(
      "/_vercel/image?url=%2Fimg%2Fp%2Fproducts%2Fa.webp&w=828&q=75",
    );
    expect(resizedImageUrl("/img/p/products/a.webp", 828, 75, false)).toBe("/img/p/products/a.webp");
    expect(resizedImageUrl("https://example.com/a.jpg", 828, 75, true)).toBe("https://example.com/a.jpg");
    expect(resizedImageUrl("/media/exit.webp", 96, 60, true)).toBe("/_vercel/image?url=%2Fmedia%2Fexit.webp&w=96&q=60");
    expect(canResize("/kasa", true)).toBe(false);
    expect(canResize("/img/p/a.webp?x=1", true)).toBe(false);
  });

  it("srcset nabraja širine, a bez smanjivanja ga nema", () => {
    expect(imageSrcSet("/img/p/a.webp", [828, 1080], 75, true)).toBe(
      "/_vercel/image?url=%2Fimg%2Fp%2Fa.webp&w=828&q=75 828w, /_vercel/image?url=%2Fimg%2Fp%2Fa.webp&w=1080&q=75 1080w",
    );
    expect(imageSrcSet("/img/p/a.webp", [828], 75, false)).toBeUndefined();
    expect(imageSrcSet(null, [828], 75, true)).toBeUndefined();
  });

  it("širine galerije su među dozvoljenima", () => {
    for (const w of GALLERY_WIDTHS) expect(IMAGE_WIDTHS).toContain(w);
  });
});
