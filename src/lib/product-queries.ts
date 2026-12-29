import { jeansFirst } from "@/lib/merchandising";
import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { publicImageUrl } from "@/lib/image-urls";
import {
  getProductBySlug,
  listProducts,
  type Catalog,
  type CatalogState,
  type ProductResult,
} from "@/lib/products.functions";
import { getHomeAssets } from "@/lib/site-assets.functions";

const FRESH_MS = 5 * 60_000;
// Dok baza ne odgovara, pregledač sam proverava ponovo, pa se prodavnica vrati
// čim baza proradi, bez ručnog osvežavanja stranice.
const RETRY_MS = 20_000;

const whileDegraded = (state: CatalogState | undefined) =>
  state && state !== "live" ? RETRY_MS : false;

const catalogOptions = {
  queryKey: ["catalog"] as const,
  queryFn: () => listProducts(),
  staleTime: (query: { state: { data?: Catalog } }) =>
    query.state.data && query.state.data.state !== "live" ? RETRY_MS : FRESH_MS,
  refetchInterval: (query: { state: { data?: Catalog } }) => whileDegraded(query.state.data?.state),
};

/** Ceo odgovor kataloga, uključujući stanje (live / stale / down). */
export const catalogQuery = () => queryOptions(catalogOptions);

/** Samo lista proizvoda, farmerke prve; deli isti keš sa catalogQuery. */
export const productsQuery = () =>
  queryOptions({ ...catalogOptions, select: (catalog: Catalog) => jeansFirst(catalog.products) });

/** Samo stanje kataloga; deli isti keš sa catalogQuery. */
export const catalogStateQuery = () =>
  queryOptions({ ...catalogOptions, select: (catalog: Catalog) => catalog.state });

const productOptions = (slug: string) => ({
  queryKey: ["product", slug] as const,
  queryFn: () => getProductBySlug({ data: { slug } }),
  staleTime: (query: { state: { data?: ProductResult } }) =>
    query.state.data && query.state.data.state !== "live" ? RETRY_MS : FRESH_MS,
  refetchInterval: (query: { state: { data?: ProductResult } }) =>
    whileDegraded(query.state.data?.state),
});

/** Odgovor za jedan proizvod, sa stanjem. */
export const productResultQuery = (slug: string) => queryOptions(productOptions(slug));

/**
 * Model koji je kupac već video u listi otvara se odmah iz te liste, bez čekanja baze. Upisuje se
 * kao zastareo, pa strana u pozadini odmah proverava stanje po brojevima.
 */
export function openFromCatalog(queryClient: QueryClient, slug: string) {
  const key = productOptions(slug).queryKey;
  if (typeof window === "undefined" || queryClient.getQueryData(key)) return;
  const catalog = queryClient.getQueryData<Catalog>(catalogOptions.queryKey);
  const found = catalog?.state === "live" ? catalog.products.find((p) => p.slug === slug) : null;
  if (!found) return;
  const gallery = (Array.isArray(found.gallery) ? found.gallery : []).map((url) => publicImageUrl(url, "p"));
  queryClient.setQueryData<ProductResult>(key, { product: { ...found, gallery }, state: "live" }, { updatedAt: 1 });
}

/** Samo proizvod (ili null). */
export const productQuery = (slug: string) =>
  queryOptions({ ...productOptions(slug), select: (result: ProductResult) => result.product });

export const homeAssetsQuery = () =>
  queryOptions({ queryKey: ["home-assets"], queryFn: () => getHomeAssets(), staleTime: FRESH_MS });
