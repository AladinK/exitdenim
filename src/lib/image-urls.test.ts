import { describe, expect, it } from "vitest";
import {
  absoluteUrl,
  canResize,
  CARD_WIDTHS,
  GALLERY_WIDTHS,
  IMAGE_WIDTHS,
  imageSrcSet,
  parseImageRequest,
  parseVariantRequest,
  publicImageUrl,
  resizedImageUrl,
  THUMB_WIDTHS,
  variantQuality,
  variantStoragePath,
  WIDE_WIDTHS,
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
    expect(publicImageUrl("https://cdn.example.com/a.webp", "p")).toBe(
      "https://cdn.example.com/a.webp",
    );
    expect(publicImageUrl("/media/exit-logo.webp", "s")).toBe("/media/exit-logo.webp");
    expect(publicImageUrl(null, "p")).toBeNull();
    expect(publicImageUrl("", "p")).toBeNull();
  });

  it("pravi apsolutni URL za pretraživače", () => {
    expect(absoluteUrl("/img/p/products/a.webp", "https://www.exit.fashion")).toBe(
      "https://www.exit.fashion/img/p/products/a.webp",
    );
    expect(absoluteUrl("https://x.rs/a.webp", "https://www.exit.fashion")).toBe(
      "https://x.rs/a.webp",
    );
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

describe("smanjene kopije fotografija", () => {
  it("prave se samo za fotografije iz skladišta, kroz našu rutu /img/w<širina>/", () => {
    expect(resizedImageUrl("/img/p/products/a.webp", 828)).toBe("/img/w828/p/products/a.webp");
    expect(resizedImageUrl("/img/s/home/hero.JPG", 1440)).toBe("/img/w1440/s/home/hero.JPG");
    expect(resizedImageUrl("/media/exit.webp", 96)).toBe("/media/exit.webp");
    expect(resizedImageUrl("https://example.com/a.jpg", 828)).toBe("https://example.com/a.jpg");
    expect(canResize("/kasa")).toBe(false);
    expect(canResize("/img/p/a.webp?x=1")).toBe(false);
    expect(canResize("/img/p/animacija.gif")).toBe(false);
  });

  it("srcset nabraja širine, a bez kopija ga nema", () => {
    expect(imageSrcSet("/img/p/a.webp", [828, 1080])).toBe(
      "/img/w828/p/a.webp 828w, /img/w1080/p/a.webp 1080w",
    );
    expect(imageSrcSet("/media/a.webp", [828])).toBeUndefined();
    expect(imageSrcSet(null, [828])).toBeUndefined();
  });

  it("adresa kopije vodi na original i dozvoljenu širinu", () => {
    expect(parseVariantRequest("w828/p/products/a.webp")).toEqual({
      width: 828,
      bucket: "product-images",
      path: "products/a.webp",
      contentType: "image/webp",
    });
    expect(parseVariantRequest("w32/s/home/hero.jpg")?.bucket).toBe("site-assets");
    expect(parseVariantRequest("w500/p/products/a.webp")).toBeNull();
    expect(parseVariantRequest("w828/p/../tajno.webp")).toBeNull();
    expect(parseVariantRequest("w828/p/a.gif")).toBeNull();
    expect(parseVariantRequest("w828/p/_w/828/products/a.webp")).toBeNull();
    expect(parseVariantRequest("p/products/a.webp")).toBeNull();
  });

  it("kopija se čuva pored originala, uvek kao WebP", () => {
    expect(variantStoragePath("products/a.webp", 828)).toBe("_w/828/products/a.webp");
    expect(variantStoragePath("home/hero.JPG", 384)).toBe("_w/384/home/hero.JPG.webp");
  });

  it("kvalitet zavisi od širine", () => {
    expect(variantQuality(32)).toBe(50);
    expect(variantQuality(96)).toBe(70);
    expect(variantQuality(192)).toBe(70);
    expect(variantQuality(384)).toBe(75);
    expect(variantQuality(1440)).toBe(75);
  });

  it("sve širine koje stranice traže su dozvoljene", () => {
    for (const w of [...GALLERY_WIDTHS, ...CARD_WIDTHS, ...THUMB_WIDTHS, ...WIDE_WIDTHS, 32]) {
      expect(IMAGE_WIDTHS).toContain(w);
    }
  });
});
