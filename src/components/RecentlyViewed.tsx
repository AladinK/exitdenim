import { useEffect, useMemo, useState } from "react";
import { ProductCard } from "@/components/ProductCard";
import type { ProductWithStock } from "@/lib/products.functions";
import { readViewed, rememberViewed } from "@/lib/recent";

/**
 * „Nedavno ste gledali“ na stranici proizvoda: do 4 modela koje je kupac otvorio na ovom
 * uređaju, bez trenutnog. Trenutni model se pamti tek posle čitanja liste.
 */
export function RecentlyViewed({
  current,
  products,
  showB2B,
}: {
  current: string;
  products: ProductWithStock[];
  showB2B?: boolean;
}) {
  const [slugs, setSlugs] = useState<string[]>([]);
  useEffect(() => {
    setSlugs(readViewed().filter((s) => s !== current));
    rememberViewed(current);
  }, [current]);
  const items = useMemo(
    () =>
      slugs
        .map((slug) => products.find((p) => p.slug === slug))
        .filter((p): p is ProductWithStock => Boolean(p))
        .slice(0, 4),
    [slugs, products],
  );
  if (!items.length) return null;
  return (
    <section className="border-t border-border section-pad">
      <div className="container-x">
        <div className="eyebrow">Nedavno ste gledali</div>
        <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-x-5 gap-y-12">
          {items.map((p) => (
            <ProductCard key={p.id} product={p} showB2B={showB2B} />
          ))}
        </div>
      </div>
    </section>
  );
}
