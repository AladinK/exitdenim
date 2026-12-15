import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { parseImageRequest, parseVariantRequest, variantStoragePath } from "@/lib/image-urls";

// Fotografije iz privatnog skladišta na stalnoj adresi sajta: /img/p/... i /img/s/...
// (vidi src/lib/image-urls.ts). Odgovor pamti CDN, pa server čita sliku iz skladišta
// samo prvi put; svaka sledeća poseta je dobija direktno sa najbliže CDN tačke.
//
// Smanjene kopije: /img/w<širina>/p/... Prvi zahtev napravi kopiju (sharp) i sačuva je u isti
// bucket (_w/<širina>/<putanja>), pa je posle toga samo čitamo, i posle nove objave sajta.
// Ako pravljenje ne uspe, šalje se original sa kratkim kešom: slika se nikad ne pokvari.
//
// Imena fajlova u skladištu sadrže vreme otpremanja, pa nova fotografija uvek dobija
// novu adresu. Zato pregledač sme da je čuva mesec dana, a CDN godinu dana (svaka nova
// objava sajta ionako prazni CDN).

const CACHE_OK = "public, max-age=2592000, s-maxage=31536000, stale-while-revalidate=86400";
/** Original umesto kopije koja nije uspela: kratko, da se kopija uskoro proba ponovo. */
const CACHE_FALLBACK = "public, max-age=300, s-maxage=300";

type Bucket = NonNullable<ReturnType<typeof parseImageRequest>>["bucket"];
type Storage = { url: string; key: string; fetch: typeof fetch };
type ReadResult =
  { kind: "ok"; bytes: ArrayBuffer; headers: Headers } | { kind: "missing" } | { kind: "error" };

function notFound(cacheSeconds: number) {
  return new Response("Slika nije pronađena.", {
    status: 404,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": `public, max-age=${cacheSeconds}, s-maxage=${cacheSeconds}`,
    },
  });
}

function unavailable(retryAfter = 60) {
  return new Response("Slika trenutno nije dostupna.", {
    status: 503,
    headers: { "Cache-Control": "no-store", "Retry-After": String(retryAfter) },
  });
}

async function openStorage(): Promise<Storage | Response> {
  const { requireAdminConfig, createSupabaseFetch, SERVER_REQUEST_TIMEOUT_MS } =
    await import("@/integrations/supabase/env");
  const { serverTransport } = await import("@/integrations/supabase/transport.server");
  try {
    const config = requireAdminConfig();
    return {
      url: config.url.replace(/\/+$/, ""),
      key: config.key,
      fetch: createSupabaseFetch(config.key, {
        timeoutMs: SERVER_REQUEST_TIMEOUT_MS * 2,
        firstAttemptTimeoutMs: 2_000,
        transport: serverTransport,
      }),
    };
  } catch (error) {
    console.error("[slike] skladište nije podešeno:", error);
    return unavailable(300);
  }
}

const encodePath = (path: string) => path.split("/").map(encodeURIComponent).join("/");

async function readObject(storage: Storage, bucket: Bucket, path: string): Promise<ReadResult> {
  let upstream: Response;
  try {
    upstream = await storage.fetch(
      `${storage.url}/storage/v1/object/authenticated/${bucket}/${encodePath(path)}`,
      {
        method: "GET",
        headers: { Authorization: `Bearer ${storage.key}` },
      },
    );
  } catch (error) {
    console.error(`[slike] skladište ne odgovara (${bucket}/${path}):`, error);
    return { kind: "error" };
  }
  if (!upstream.ok) {
    await upstream.body?.cancel().catch(() => {});
    // Skladište javlja nepostojeći fajl kao 400 ili 404.
    if (upstream.status === 400 || upstream.status === 404) return { kind: "missing" };
    console.error(`[slike] skladište je vratilo ${upstream.status} za ${bucket}/${path}`);
    return { kind: "error" };
  }
  // Slika se pročita cela pre slanja: CDN tako nikad ne zapamti prekinut fajl.
  try {
    return { kind: "ok", bytes: await upstream.arrayBuffer(), headers: upstream.headers };
  } catch (error) {
    console.error(`[slike] prekinuto čitanje ${bucket}/${path}:`, error);
    return { kind: "error" };
  }
}

async function writeObject(
  storage: Storage,
  bucket: Bucket,
  path: string,
  bytes: Uint8Array,
  contentType: string,
) {
  const res = await storage.fetch(
    `${storage.url}/storage/v1/object/${bucket}/${encodePath(path)}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${storage.key}`,
        "Content-Type": contentType,
        "Cache-Control": "max-age=31536000",
        "x-upsert": "true",
      },
      body: bytes as BodyInit,
    },
  );
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`upis ${res.status}: ${text.slice(0, 200)}`);
  }
}

function imageResponse(
  bytes: ArrayBuffer | Uint8Array,
  contentType: string,
  method: "GET" | "HEAD",
  cacheControl: string,
  extra: Record<string, string> = {},
  upstreamHeaders?: Headers,
) {
  const headers = new Headers({
    "Content-Type": contentType,
    "Content-Length": String(bytes.byteLength),
    "Cache-Control": cacheControl,
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    ...extra,
  });
  for (const name of ["etag", "last-modified"]) {
    const value = upstreamHeaders?.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(method === "HEAD" ? null : (bytes as BodyInit), { status: 200, headers });
}

async function serveImage(splat: string, method: "GET" | "HEAD"): Promise<Response> {
  const parsed = parseImageRequest(splat);
  if (!parsed) return notFound(3600);
  const storage = await openStorage();
  if (storage instanceof Response) return storage;
  const original = await readObject(storage, parsed.bucket, parsed.path);
  if (original.kind === "missing") return notFound(300);
  if (original.kind === "error") return unavailable();
  return imageResponse(original.bytes, parsed.contentType, method, CACHE_OK, {}, original.headers);
}

async function serveVariant(
  variant: NonNullable<ReturnType<typeof parseVariantRequest>>,
  method: "GET" | "HEAD",
): Promise<Response> {
  const storage = await openStorage();
  if (storage instanceof Response) return storage;
  const variantPath = variantStoragePath(variant.path, variant.width);

  // 1. Gotova kopija.
  const stored = await readObject(storage, variant.bucket, variantPath);
  if (stored.kind === "ok") {
    return imageResponse(
      stored.bytes,
      "image/webp",
      method,
      CACHE_OK,
      { "X-Exit-Variant": "stored" },
      stored.headers,
    );
  }

  // 2. Original.
  const original = await readObject(storage, variant.bucket, variant.path);
  if (original.kind === "missing") return notFound(300);
  if (original.kind === "error") return unavailable();

  // 3. Nova kopija; ako ne uspe, ide original (kratko keširan).
  let made: Awaited<ReturnType<typeof import("@/lib/image-variants.server").makeVariant>>;
  try {
    const { makeVariant } = await import("@/lib/image-variants.server");
    made = await makeVariant(original.bytes, variant.width, variant.contentType);
  } catch (error) {
    console.error(
      `[slike] kopija ${variant.width} nije napravljena (${variant.bucket}/${variant.path}):`,
      error,
    );
    return imageResponse(original.bytes, variant.contentType, method, CACHE_FALLBACK, {
      "X-Exit-Variant": "original",
    });
  }

  // 4. Čuvanje za sve sledeće posete; neuspeh ne kvari ovaj prikaz.
  try {
    await writeObject(storage, variant.bucket, variantPath, made.bytes, made.contentType);
  } catch (error) {
    console.error(
      `[slike] kopija ${variant.width} nije sačuvana (${variant.bucket}/${variantPath}):`,
      error,
    );
  }
  return imageResponse(made.bytes, made.contentType, method, CACHE_OK, {
    "X-Exit-Variant": "generated",
  });
}

function handle(splat: string, method: "GET" | "HEAD"): Promise<Response> {
  const variant = parseVariantRequest(splat);
  if (variant) return serveVariant(variant, method);
  // /img/w<broj>/... sa nedozvoljenom širinom ili lošom putanjom
  if (/^w\d+\//.test(splat)) return Promise.resolve(notFound(3600));
  return serveImage(splat, method);
}

export const Route = createFileRoute("/img/$")({
  server: {
    handlers: {
      GET: ({ params }) => handle(params._splat ?? "", "GET"),
      HEAD: ({ params }) => handle(params._splat ?? "", "HEAD"),
    },
  },
});
