import { useRef, useState, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { productsQuery } from "@/lib/product-queries";
import { productAlt } from "@/lib/seo-labels";
import { Button } from "@/components/ui/button";
import { SmartImg } from "@/components/SmartImg";
import { fitName } from "@/lib/fit-names";
import { fitPhoto } from "@/lib/fit-photos";
import { WIDE_WIDTHS } from "@/lib/image-urls";

// Samo farmerke, po kroju (vlasnik, 29. 12. 2026: cargo i chino su po strani). Slika pokazuje
// kroj (fit-photos.ts); kroj bez modela u katalogu se ne prikazuje.
const FITS = [
  { to: "/regular-slim-farmerke", fit: "Regular Slim", name: "Regular Slim" },
  { to: "/relaxed-farmerke", fit: "Relaxed", name: "Regular, opušteniji i ravan" },
  { to: "/bootcut-farmerke", fit: "Bootcut", name: "Bootcut" },
  { to: "/cropped-farmerke", fit: "Cropped", name: "Cropped" },
] as const;

export function CategorySlider() {
  const { data: products } = useSuspenseQuery(productsQuery());
  const slides = FITS.flatMap((f) => {
    const model = products.find((p) => p.category === "jeans" && p.fit === f.fit && p.image_url);
    return model ? [{ ...f, model, photo: fitPhoto(f.fit) }] : [];
  });
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const sync = () => setEdges({ start: element.scrollLeft < 2, end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 2 });
    const observer = new ResizeObserver(sync);
    observer.observe(element);
    element.addEventListener("scroll", sync, { passive: true });
    sync();
    return () => { observer.disconnect(); element.removeEventListener("scroll", sync); };
  }, []);
  const move = (direction: number) => {
    const element = track.current;
    const first = element?.firstElementChild;
    if (!element || !first) return;
    const gap = parseFloat(getComputedStyle(element).columnGap) || 0;
    element.scrollBy({ left: direction * (first.getBoundingClientRect().width + gap), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };
  if (slides.length === 0) return null;
  return (
    <section className="exit-category-campaigns exit-category-slider px-4 md:px-8 py-6 md:py-8" aria-label="Farmerke po kroju" aria-roledescription="slajder">
      <div ref={track} id="exit-category-track" className="exit-category-track" tabIndex={0} aria-label="Krojevi muških farmerki" onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); move(event.key === "ArrowLeft" ? -1 : 1); }
      }}>
        {slides.map(({ to, fit, name, model, photo }) => (
          <Link key={fit} to={to} className="exit-category-entry group block relative overflow-hidden rounded-lg">
            <div className="exit-category-image overflow-hidden bg-secondary">
              {photo
                ? <img {...photo} sizes="(min-width: 768px) 44vw, 86vw" alt={`Muške farmerke, kroj ${fitName(fit)}`} width={800} height={1000} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                : <SmartImg src={model.image_url} widths={WIDE_WIDTHS} sizes="(min-width: 768px) 44vw, 86vw" alt={productAlt(model)} width={1000} height={1500} className="h-full w-full object-cover" />}
            </div>
            <div className="exit-category-label px-4 py-2"><h3 className="text-base font-normal">{name}</h3></div>
          </Link>
        ))}
      </div>
      <div className="exit-category-slider-controls">
        <Button variant="ghost" size="icon" aria-label="Prethodni kroj" title="Prethodni kroj" aria-controls="exit-category-track" disabled={edges.start} onClick={() => move(-1)}><ArrowLeft /></Button>
        <Button variant="ghost" size="icon" aria-label="Sledeći kroj" title="Sledeći kroj" aria-controls="exit-category-track" disabled={edges.end} onClick={() => move(1)}><ArrowRight /></Button>
      </div>
    </section>
  );
}