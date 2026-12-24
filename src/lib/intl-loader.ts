import type { QueryClient } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { loadCatalog } from "@/lib/catalog-loader";
import { markTemporarilyUnavailable } from "@/lib/http-status";
import { productResultQuery } from "@/lib/product-queries";

/** Model i katalog (zbog sličnih modela) za englesku i nemačku stranu modela. */
export async function loadIntlProduct(queryClient: QueryClient, slug: string) {
  const [result] = await Promise.all([
    queryClient.ensureQueryData(productResultQuery(slug)),
    loadCatalog(queryClient),
  ]);
  if (result.product) return { product: result.product };
  if (result.state !== "down") throw notFound();
  markTemporarilyUnavailable();
  return { product: null };
}
