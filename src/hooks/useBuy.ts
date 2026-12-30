import { useCart } from "@/hooks/useCart";
import { ecommerce, itemFromProduct } from "@/lib/analytics";
import { traceOf, type ProductAdvice } from "@/lib/fit/types";
import type { ProductWithStock } from "@/lib/products.functions";
import { rememberSize } from "@/lib/shopper-context";

/** Jedan par u korpu: isti podaci, pamćenje broja i merenje, ma odakle kupac dodao. */
export function useBuy() {
  const { add } = useCart();
  return (
    product: ProductWithStock,
    size: string,
    source: string,
    advice?: ProductAdvice | null,
  ) => {
    add(
      {
        productId: product.id!,
        sku: product.sku!,
        slug: product.slug!,
        name: product.name!,
        size,
        unitPrice: Number(product.retail),
        image: product.image_url,
        bundle: product.bundle_offer !== false,
        fit: advice ? traceOf(advice) : undefined,
      },
      1,
    );
    rememberSize(size);
    ecommerce.addToCart(
      itemFromProduct(
        { ...product, name: product.name!, retail: product.retail! },
        { item_variant: size },
      ),
    );
    ecommerce.cta(source, product.fit ?? "");
  };
}
