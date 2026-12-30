import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { BRAND } from "@/lib/brand";
import { isValidPhone, samePhone } from "@/lib/cart-helpers";
import {
  LEGACY_BUNDLE_CODE,
  LEGACY_RULE_UNTIL,
  bestDiscount,
  bundleCode,
  legacyBundleAmount,
} from "@/lib/discounts";
import { feedbackItems, isOrderOwner, type FeedbackItem } from "@/lib/fit/outcome";
import { cleanTrace } from "@/lib/fit/trace";
import { belgradeDate } from "@/lib/sale";
import { BUNDLE_OFFERS } from "@/lib/bundle-pricing";
import { secondPairCode, secondPairLeft, secondPairOpen } from "@/lib/second-pair";
import { inBundleOffer, wheelPct } from "@/lib/promotion-validator";

const itemSchema = z.object({
  productId: z.string().uuid(),
  size: z.string().min(1).max(8),
  quantity: z.number().int().min(1).max(20),
  // Trag preporuke broja; neispravan se odbacuje, a porudžbina ide dalje.
  fit: z.unknown().transform(cleanTrace),
});

const contactSchema = z.object({
  // Email je opcion: kupci pouzećem često ga nemaju ili ne žele da ga daju; telefon je obavezan.
  email: z
    .string()
    .trim()
    .max(255)
    .optional()
    .default("")
    .refine((v) => v === "" || z.string().email().safeParse(v).success, "Email nije ispravan"),
  name: z.string().trim().min(2).max(120),
  phone: z
    .string()
    .trim()
    .min(6)
    .max(40)
    .refine(isValidPhone, "Telefon nije ispravan. Upišite broj, na primer 064 123 4567."),
});

const shippingSchema = z.object({
  address: z.string().trim().min(3).max(200),
  city: z.string().trim().min(2).max(80),
  postal: z.string().trim().max(12).default(""),
  country: z.string().trim().min(2).max(80).default("Srbija"),
});

const orderInput = z.object({
  items: z.array(itemSchema).min(1).max(20),
  contact: contactSchema,
  shipping: shippingSchema,
  note: z.string().trim().max(500).optional().nullable(),
  promo: z
    .object({ code: z.string().trim().min(4).max(40), pct: z.number().int() })
    .optional()
    .nullable(),
  /** Prethodno slanje iste porudžbine nije dobilo odgovor (vidi existingOrder). */
  retry: z.boolean().optional(),
  /** Iznos „Ukupno“ koji je kupac video pre slanja; server nikad ne naplaćuje više od toga. */
  shownTotal: z.number().nonnegative().max(100_000_000).optional(),
});

/** Stavke porudžbine kao jedan red, bez obzira na redosled. */
const lineKey = (items: { product_id: string | null; size: string; quantity: number }[]) =>
  items
    .map((i) => `${i.product_id}:${i.size}:${i.quantity}`)
    .sort()
    .join("|");

const FREE_SHIPPING_OVER = 0; // free shipping on all orders
const SHIPPING_FLAT = 0;

/**
 * Create a customer (retail) order. Works for guests and authenticated users.
 * Server recalculates prices from DB (never trusts client).
 */
export const createCustomerOrder = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => orderInput.parse(d))
  .handler(({ data }) => placeOrder(data));

/** `secondOf`: broj porudžbine uz koju ide drugi par po ceni paketa (proverava addSecondPair). */
async function placeOrder(data: z.infer<typeof orderInput>, secondOf?: string) {
  const { createPublicServerClient, supabaseAdmin } =
    await import("@/integrations/supabase/client.server");
  const sb = createPublicServerClient();

  // Odgovor na prvo slanje je možda izgubljen na mreži, a porudžbina upisana. Kad pregledač javi
  // ponovno slanje, ista porudžbina (telefon, adresa, stavke) od pre najviše dva sata se vraća
  // umesto da se upiše druga.
  if (data.retry) {
    const { data: recent, error } = await supabaseAdmin
      .from("customer_orders")
      .select(
        "id, order_number, subtotal, shipping_cost, total, customer_order_items(product_id, size, quantity)",
      )
      .eq("customer_phone", data.contact.phone)
      .eq("shipping_address", data.shipping.address)
      .eq("shipping_city", data.shipping.city)
      .eq("status", "pending")
      .gte("created_at", new Date(Date.now() - 2 * 3600_000).toISOString())
      .order("created_at", { ascending: false })
      .limit(5);
    if (error) console.error("[porudžbina] provera ponovnog slanja nije uspela:", error.message);
    const wanted = lineKey(data.items.map((i) => ({ ...i, product_id: i.productId })));
    const same = recent?.find((o) => lineKey(o.customer_order_items) === wanted);
    if (same) {
      return {
        orderNumber: same.order_number,
        id: same.id,
        subtotal: Number(same.subtotal),
        shipping_cost: Number(same.shipping_cost),
        total: Number(same.total),
      };
    }
  }

  // Try to read authenticated user from bearer, if any
  let userId: string | null = null;
  try {
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const auth = getRequestHeader("authorization");
    if (auth?.startsWith("Bearer ")) {
      const token = auth.slice(7);
      const { data: u } = await sb.auth.getUser(token);
      userId = u.user?.id ?? null;
    }
  } catch {}

  const ids = Array.from(new Set(data.items.map((i) => i.productId)));
  // Katalog za preporuke u potvrdi kupcu čita se uporedo sa proverom, da porudžbina
  // ne čeka duže; potreban je samo kad kupac ima e-mail.
  const { EMAIL_PRODUCT_FIELDS } = await import("@/lib/email-templates/format");
  const [{ data: products, error: pErr }, { data: availability, error: sErr }, catalogRead] =
    await Promise.all([
      sb
        .from("products_public")
        .select("id, sku, name, retail, sizes, active, slug, image_url, category, bundle_offer")
        .in("id", ids),
      sb.rpc("get_stock_availability"),
      // Greška ovde nikad ne obara porudžbinu: potvrda tada ide bez preporuka.
      data.contact.email
        ? Promise.resolve(
            sb
              .from("products_public")
              .select(EMAIL_PRODUCT_FIELDS)
              .eq("active", true)
              .order("sort_order", { ascending: true }),
          ).catch((error: unknown) => ({ data: null, error: { message: String(error) } }))
        : Promise.resolve(null),
    ]);
  if (pErr) throw new Error(pErr.message);
  // Stanje se proverava i na serveru: korpa na telefonu kupca može biti stara danima.
  // Ako sama provera stanja ne uspe, porudžbinu ne odbijamo zbog toga.
  if (sErr) console.error("[porudžbina] provera stanja nije uspela:", sErr.message);
  const inStock = sErr
    ? null
    : new Set(
        (availability ?? []).filter((s) => s.in_stock).map((s) => `${s.product_id}:${s.size}`),
      );

  let subtotal = 0;
  const bundleLines: { price: number; quantity: number; eligible: boolean }[] = [];
  const items = data.items.map((i) => {
    const p = products?.find((x) => x.id === i.productId);
    if (!p || !p.active)
      throw new Error(
        `Artikal ${p?.name ? `${p.name} ` : ""}više nije u prodaji. Uklonite ga iz korpe, pa pošaljite porudžbinu.`,
      );
    if (!p.sizes?.includes(i.size))
      throw new Error(`Veličina ${i.size} nije dostupna za ${p.name}`);
    if (inStock && !inStock.has(`${p.id}:${i.size}`)) {
      throw new Error(
        `Veličina ${i.size} za model ${p.name} je u međuvremenu rasprodata. Uklonite je iz korpe ili izaberite drugu veličinu.`,
      );
    }
    const price = Number(p.retail);
    subtotal += price * i.quantity;
    bundleLines.push({ price, quantity: i.quantity, eligible: inBundleOffer(p) });
    return {
      product_id: p.id!,
      product_name: p.name!,
      product_sku: p.sku!,
      size: i.size,
      quantity: i.quantity,
      unit_price: price,
    };
  });

  const shipping_cost = subtotal >= FREE_SHIPPING_OVER ? 0 : SHIPPING_FLAT;
  // Popust se računa ovde, ne veruje se korpi: paket EXIT DUO / EXIT TRIO (po cenama i
  // učešću modela iz baze) ili točak sreće (samo 5/10/15%), onaj koji je veći; ne sabiraju se.
  const best = bestDiscount(bundleLines, wheelPct(data.promo?.pct));
  let pct = best.pct;
  let discount = best.amount;
  let promoCode =
    best.source === "wheel"
      ? data.promo!.code
      : best.source === "bundle"
        ? bundleCode(best.bundle)
        : null;
  // Prelazni period (vidi LEGACY_RULE_UNTIL): korpa sa starim kodom u pregledaču prikazala je
  // „10% za 2+ komada“; ako je to za kupca povoljnije, naplaćuje se to što je video.
  if (data.shownTotal == null && belgradeDate() <= LEGACY_RULE_UNTIL) {
    const pieces = items.reduce((s, it) => s + it.quantity, 0);
    const legacy = legacyBundleAmount(subtotal, pieces);
    if (legacy > discount) {
      discount = legacy;
      pct = 10;
      promoCode = LEGACY_BUNDLE_CODE;
    }
  }
  if (secondOf) {
    if (!bundleLines.every((l) => l.eligible)) throw new Error("Artikal nije u ovoj ponudi.");
    discount = BUNDLE_OFFERS.duo.saving;
    pct = 0;
    promoCode = secondPairCode(secondOf);
  }
  const total = subtotal - discount + shipping_cost;
  // Kupac pre slanja vidi iznos koji plaća (ZZP čl. 32): ako bi server naplatio više od toga
  // (cena ili učešće u paketu promenjeni dok je kasa bila otvorena), porudžbina se ne upisuje.
  if (data.shownTotal != null && total > data.shownTotal) {
    throw new Error(
      "Iznos je promenjen dok je kasa bila otvorena. Proverite novi iznos i pošaljite ponovo.",
    );
  }

  // Use admin client for the write path: everything is validated & priced server-side.
  // This avoids RLS EXISTS-subquery blocking guests from inserting order items.
  const insertClient = supabaseAdmin;

  const { data: order, error: oErr } = await insertClient
    .from("customer_orders")
    .insert({
      user_id: userId,
      customer_email: data.contact.email,
      customer_name: data.contact.name,
      customer_phone: data.contact.phone,
      shipping_address: data.shipping.address,
      shipping_city: data.shipping.city,
      shipping_postal: data.shipping.postal,
      shipping_country: data.shipping.country || "Srbija",
      shipping_method: "courier",
      shipping_cost,
      subtotal,
      discount,
      promo_code: promoCode,
      promo_pct: pct,
      total,
      payment_method: "cod",
      status: "pending",
      note: data.note || null,
    })
    .select("id, order_number")
    .single();
  if (oErr || !order) throw new Error(oErr?.message || "Greška pri kreiranju porudžbine");

  const { error: iErr } = await insertClient
    .from("customer_order_items")
    .insert(items.map((it) => ({ ...it, order_id: order.id })));
  if (iErr) {
    // Porudžbina bez stavki ne sme da ostane: ponovno slanje bi je vratilo kao uspešnu.
    await insertClient.from("customer_orders").delete().eq("id", order.id);
    throw new Error(iErr.message);
  }

  const notify = async () => {
    // Obaveštenja idu paralelno i nikad ne obaraju porudžbinu: ona je već upisana.
    // Vlasnik dobija Telegram poruku i e-mail (dva kanala, da nijedna ne promakne),
    // kupac potvrdu na e-mail.
    const fullAddress = `${data.shipping.address}, ${data.shipping.postal} ${data.shipping.city}`;
    const [{ notifyOrderTelegram }, { sendTemplateEmail }, mail] = await Promise.all([
      import("./telegram.server"),
      import("@/lib/email-templates/send-email"),
      import("@/lib/email-templates/format"),
    ]);
    // Slike i linkovi modela za e-mailove; preporuke samo u potvrdi kupcu. Porudžbina
    // je već upisana, pa greška u pripremi e-maila samo vraća obične stavke.
    const CAMPAIGN = "potvrda-porudzbine";
    let ownerItems: unknown[] = items;
    let customerItems: unknown[] = items;
    let recommendations: unknown[] = [];
    try {
      if (catalogRead?.error) {
        console.error("[porudžbina] katalog za preporuke nije učitan:", catalogRead.error.message);
      }
      const catalog =
        catalogRead && !catalogRead.error
          ? mail.withStock(catalogRead.data, sErr ? null : availability)
          : [];
      ownerItems = mail.emailItems(items, products ?? []);
      customerItems = mail.emailItems(items, [...(products ?? []), ...catalog], CAMPAIGN);
      recommendations = mail.emailRecommendations(catalog, items, CAMPAIGN);
    } catch (error) {
      console.error("[porudžbina] podaci za e-mail nisu pripremljeni:", error);
    }
    const outcomes = await Promise.allSettled([
      notifyOrderTelegram({
        orderNumber: order.order_number,
        name: data.contact.name,
        phone: data.contact.phone,
        email: data.contact.email,
        address: data.shipping.address,
        city: data.shipping.city,
        postal: data.shipping.postal,
        items,
        shipping: shipping_cost,
        discount,
        promoCode,
        total,
        note: data.note,
      }),
      sendTemplateEmail("order-notification", process.env.ORDER_NOTIFY_EMAIL || BRAND.email, {
        templateData: {
          orderNumber: order.order_number,
          name: data.contact.name,
          phone: data.contact.phone,
          email: data.contact.email,
          address: fullAddress,
          items: ownerItems,
          subtotal,
          shipping: shipping_cost,
          discount,
          promoCode,
          total,
          note: data.note,
          createdAt: new Date().toISOString(),
        },
        idempotencyKey: `order-notification-${order.id}`,
        replyTo: data.contact.email || undefined,
      }),
      // Potvrda kupcu ide samo ako je upisao email.
      data.contact.email
        ? sendTemplateEmail("order-confirmation", data.contact.email, {
            templateData: {
              name: data.contact.name,
              orderNumber: order.order_number,
              items: customerItems,
              recommendations,
              subtotal,
              shipping: shipping_cost,
              discount,
              promoCode,
              total,
              address: fullAddress,
              phone: data.contact.phone,
            },
            idempotencyKey: `order-confirmation-${order.id}`,
          })
        : Promise.resolve({ sent: false, skipped: true }),
    ]);
    outcomes.forEach((outcome, index) => {
      if (outcome.status === "rejected") {
        console.error(
          `[porudžbina ${order.order_number}] obaveštenje ${index + 1}/3 nije poslato:`,
          outcome.reason,
        );
      }
    });
    const ownerNotified =
      (outcomes[0].status === "fulfilled" && outcomes[0].value === true) ||
      (outcomes[1].status === "fulfilled" && outcomes[1].value.sent);
    if (!ownerNotified) {
      console.error(
        `[porudžbina ${order.order_number}] VLASNIK NIJE OBAVEŠTEN: podesite TELEGRAM_BOT_TOKEN ili RESEND_API_KEY.`,
      );
    }
  };
  // Kupac ne čeka Telegram i e-mail: na Vercel-u se šalju posle odgovora (waitUntil), a gde toga
  // nema, pre odgovora, da nijedna porudžbina ne ostane bez obaveštenja.
  const work = notify().catch((error) =>
    console.error(`[porudžbina ${order.order_number}] obaveštenja nisu poslata:`, error),
  );
  const context = (
    globalThis as Record<
      symbol,
      { get?: () => { waitUntil?: (p: Promise<unknown>) => void } } | undefined
    >
  )[Symbol.for("@vercel/request-context")]?.get?.();
  // Preporučen i kupljen broj, za admin („Tačnost broja“). Kupac ne čeka ni na ovo, a greška (ili
  // baza bez te tabele) ne menja ništa: porudžbina je već upisana.
  const outcomes = import("@/lib/fit/outcome.server")
    .then(({ logFitOutcomes }) => logFitOutcomes(supabaseAdmin, order.id, data.items))
    .catch(() => false);
  if (context?.waitUntil) {
    context.waitUntil(work);
    context.waitUntil(outcomes);
  } else await work;

  return { orderNumber: order.order_number, id: order.id, subtotal, shipping_cost, total };
}

/**
 * Drugi par uz tek poslatu porudžbinu (vidi second-pair.ts). Kupac šalje samo model i broj; adresa
 * i kontakt se uzimaju iz prve porudžbine, a dokaz da je njegova je telefon ili e-mail iz nje.
 */
export const addSecondPair = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        orderNumber: z.string().trim().min(4).max(40),
        email: z.string().trim().max(255).optional(),
        phone: z.string().trim().max(40).optional(),
        productId: z.string().uuid(),
        size: z.string().min(1).max(8),
        fit: itemSchema.shape.fit,
        shownTotal: z.number().nonnegative(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: first, error } = await supabaseAdmin
      .from("customer_orders")
      .select("*, customer_order_items(quantity)")
      .eq("order_number", data.orderNumber)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const mine =
      first &&
      ((data.phone && samePhone(first.customer_phone ?? "", data.phone)) ||
        (data.email &&
          (first.customer_email ?? "").trim().toLowerCase() === data.email.toLowerCase()));
    if (!first || !mine) throw new Error("Porudžbina nije pronađena.");
    // Ponovljen dodir ili izgubljen odgovor: drugi par postoji samo jednom.
    const { data: before, error: bErr } = await supabaseAdmin
      .from("customer_orders")
      .select("order_number, total")
      .eq("promo_code", secondPairCode(first.order_number))
      .limit(1);
    if (bErr) throw new Error(bErr.message);
    if (before?.[0]) return { orderNumber: before[0].order_number, total: Number(before[0].total) };
    if (!secondPairOpen(first)) throw new Error("Ponuda je istekla.");
    const made = await placeOrder(
      orderInput.parse({
        items: [{ productId: data.productId, size: data.size, quantity: 1, fit: data.fit }],
        contact: {
          email: first.customer_email ?? "",
          name: first.customer_name,
          phone: first.customer_phone,
        },
        shipping: {
          address: first.shipping_address,
          city: first.shipping_city,
          postal: first.shipping_postal ?? "",
          country: first.shipping_country ?? "Srbija",
        },
        note: `Drugi par: spakovati zajedno sa porudžbinom ${first.order_number}.`,
        shownTotal: data.shownTotal,
      }),
      first.order_number,
    );
    return { orderNumber: made.orderNumber, total: made.total };
  });

/** Authenticated user's own retail order history */
export const listMyCustomerOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("customer_orders")
      .select(
        "id, order_number, status, total, subtotal, shipping_cost, created_at, customer_order_items(id, product_name, product_sku, size, quantity, unit_price)",
      )
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

/**
 * Javni pregled porudžbine: broj porudžbine i email ili telefon kojim je poručeno
 * (gost bez naloga). Bez oba podatka porudžbina se ne prikazuje.
 */
export const lookupCustomerOrder = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        orderNumber: z.string().trim().min(4).max(40),
        email: z.string().trim().email().max(255).optional(),
        phone: z.string().trim().min(6).max(40).optional(),
      })
      .refine((v) => !!v.email || !!v.phone, "Potreban je email ili telefon")
      .parse(d),
  )
  .handler(async ({ data }) => {
    // Broj porudžbine je datum i četiri cifre: ko zna nečiji telefon ne sme redom da ih isproba.
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const ip =
      (getRequestHeader("x-real-ip") ?? getRequestHeader("x-forwarded-for") ?? "")
        .split(",")[0]
        .trim() || "nepoznato";
    const { allow } = await import("@/lib/rate-limit.server");
    if (!allow(`porudzbina:${ip}`, 60, 10 * 60_000))
      throw new Error("Previše pokušaja. Pokušajte ponovo za nekoliko minuta.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("customer_orders")
      .select(
        "id, order_number, status, total, subtotal, discount, promo_code, shipping_cost, shipping_address, shipping_city, shipping_postal, shipping_country, customer_name, customer_email, customer_phone, created_at, customer_order_items(id, product_name, product_sku, size, quantity, unit_price)",
      )
      .eq("order_number", data.orderNumber)
      .limit(5);
    if (error) throw new Error(error.message);
    const match = (rows ?? []).find((o) => isOrderOwner(o, data));
    if (!match) return null;
    // Email i telefon kupca se ne vraćaju u pregledač.
    const { customer_email: _e, customer_phone: _p, ...order } = match;
    let secondPair = secondPairLeft(match);
    if (secondPair) {
      const { data: taken, error: tErr } = await supabaseAdmin
        .from("customer_orders")
        .select("id")
        .eq("promo_code", secondPairCode(match.order_number))
        .limit(1);
      if (tErr || taken?.length) secondPair = 0;
    }
    // Pitanje „Kako ti odgovaraju farmerke?“ i dosadašnji odgovori, tek kad je paket isporučen;
    // `null` znači da se pitanje ne postavlja (baza još nema gde da upiše odgovor).
    let feedback: FeedbackItem[] | null = null;
    if (match.status === "delivered") {
      const { fitRpc } = await import("@/lib/fit/outcome.server");
      const read = await fitRpc(supabaseAdmin, "get_fit_outcomes", { p_order: match.id });
      feedback = read.ok ? feedbackItems(read.data) : null;
    }
    return { ...order, secondPair, feedback };
  });
