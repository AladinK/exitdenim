import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

// ===== Product schemas =====
const productSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z.string().min(1).max(120).regex(/^[a-z0-9-]+$/, "samo mala slova, brojevi i crtice"),
  sku: z.string().min(1).max(60),
  name: z.string().min(1).max(160),
  category: z.enum(["jeans", "chino", "cargo"]),
  fit: z.enum(["Slim", "Regular Slim", "Relaxed", "Bootcut", "Flare", "Cargo", "Cropped"]),
  fabric: z.string().min(1).max(200),
  weight: z.string().min(1).max(40),
  sizes: z.array(z.string().min(1).max(8)).min(1),
  wholesale: z.number().nonnegative(),
  retail: z.number().nonnegative(),
  moq: z.number().int().nonnegative(),
  delivery: z.string().min(1).max(80),
  description: z.string().max(2000).nullable().optional(),
  color: z.string().min(1).max(60),
  image_url: z.string().max(500).nullable().optional(),
  gallery: z.array(z.string().min(1).max(500)).max(20).optional(),
  active: z.boolean(),
  on_sale: z.boolean().optional(),
  sort_order: z.number().int(),
  // Dužina nogavice po broju, cm (unutrašnji šav); null kad nije upisana.
  inseam_cm: z.record(z.string().min(1).max(8), z.number().min(50).max(120)).nullable().optional(),
  model_height_cm: z.number().int().min(140).max(220).nullable().optional(),
});

const stockSchema = z.object({
  productId: z.string().uuid(),
  entries: z.array(z.object({ size: z.string().min(1).max(8), quantity: z.number().int().nonnegative() })),
});


async function assertAdmin(supabase: any, userId: string) {
  const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!data) throw new Error("Forbidden: admin role required.");
}

export const listPartners = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data, error } = await context.supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data;
  });

export const setPartnerStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      partnerId: z.string().uuid(),
      status: z.enum(["pending", "approved", "rejected"]),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    // Admin update bypasses the self-status-locking policy via the
    // "Admins update any profile" policy.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("profiles")
      .update({ status: data.status })
      .eq("id", data.partnerId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listAllOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data, error } = await context.supabase
      .from("orders")
      .select("*, order_items(*, products(sku, name, color))")
      .neq("status", "draft")
      .order("submitted_at", { ascending: false });
    if (error) throw new Error(error.message);
    const userIds = Array.from(new Set((data ?? []).map((o: any) => o.user_id).filter(Boolean)));
    let profilesById: Record<string, any> = {};
    if (userIds.length) {
      const { data: profs } = await context.supabase
        .from("profiles")
        .select("id, boutique_name, country, city, email")
        .in("id", userIds);
      profilesById = Object.fromEntries((profs ?? []).map((p: any) => [p.id, p]));
    }
    return (data ?? []).map((o: any) => ({ ...o, profiles: profilesById[o.user_id] ?? null }));
  });

export const updateOrderStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      orderId: z.string().uuid(),
      status: z.enum(["submitted", "confirmed", "shipped", "cancelled"]),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("orders")
      .update({ status: data.status })
      .eq("id", data.orderId);
    if (error) throw new Error(error.message);

    return { ok: true };
  });

export const adminStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const sb = context.supabase;
    const [partners, pending, submitted, confirmed] = await Promise.all([
      sb.from("profiles").select("id", { count: "exact", head: true }),
      sb.from("profiles").select("id", { count: "exact", head: true }).eq("status", "pending"),
      sb.from("orders").select("id", { count: "exact", head: true }).eq("status", "submitted"),
      sb.from("orders").select("id", { count: "exact", head: true }).eq("status", "confirmed"),
    ]);
    return {
      partners: partners.count ?? 0,
      pending: pending.count ?? 0,
      submitted: submitted.count ?? 0,
      confirmed: confirmed.count ?? 0,
    };
  });

// =========================================================================
// PRODUCTS / STOCK / IMAGES (admin)
// =========================================================================

export const adminListProducts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    // Wholesale column is not readable through the Data API by any role
    // except service_role; use the admin client after verifying admin.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: products, error } = await supabaseAdmin
      .from("products")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    const { data: stock } = await supabaseAdmin.from("stock").select("*");
    const stockBy: Record<string, Record<string, number>> = {};
    (stock || []).forEach((s: any) => {
      (stockBy[s.product_id] ||= {})[s.size] = s.quantity;
    });
    return (products || []).map((p: any) => ({ ...p, stock: stockBy[p.id] || {} }));
  });

export const upsertProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => productSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const payload = { ...data };
    if (!payload.id) delete (payload as any).id;
    // Use admin client so the returning `select('*')` can read the wholesale
    // column, which is revoked from all non-service_role roles.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("products")
      .upsert(payload, { onConflict: "id" })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return row;
  });


export const deleteProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase.from("products").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const upsertStock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => stockSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const rows = data.entries.map((e) => ({
      product_id: data.productId,
      size: e.size,
      quantity: e.quantity,
    }));
    const { error } = await context.supabase
      .from("stock")
      .upsert(rows, { onConflict: "product_id,size" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * Resolves a stored image reference (full URL or storage path inside the
 * `product-images` bucket) to a long-lived signed URL the browser can render.
 */
export const signProductImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ path: z.string().min(1).max(500) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (/^https?:\/\//i.test(data.path)) return { url: data.path };
    const { data: signed, error } = await context.supabase
      .storage.from("product-images")
      .createSignedUrl(data.path, 60 * 60 * 24 * 365);
    if (error) throw new Error(error.message);
    return { url: signed.signedUrl };
  });

// ===== Retail (customer) orders =====
export const listAllCustomerOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data, error } = await context.supabase
      .from("customer_orders")
      .select("*, customer_order_items(*)")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const updateCustomerOrderStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      orderId: z.string().uuid(),
      status: z.enum(["pending", "confirmed", "shipped", "delivered", "cancelled"]),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("customer_orders")
      .update({ status: data.status })
      .eq("id", data.orderId);
    if (error) throw new Error(error.message);

    if (data.status !== "pending") {
      try {
        const { data: o } = await context.supabase
          .from("customer_orders")
          .select(
            "order_number, customer_email, customer_name, customer_phone, shipping_address, shipping_city, shipping_postal, shipping_method, pickup_point, subtotal, discount, promo_code, credit_used, shipping_cost, total, created_at, customer_order_items(product_id, product_name, product_sku, size, quantity, unit_price)",
          )
          .eq("id", data.orderId)
          .single();
        // Store kredit: okidač u bazi ga aktivira čim je porudžbina isporučena; kupac to
        // saznaje u istom e-mailu ("paket je stigao, a tebe čeka X din").
        let creditReady: {
          id: string;
          amount: number;
          expiresOn: string | null;
          href: string;
        } | null = null;
        if (data.status === "delivered") {
          const [{ supabaseAdmin }, credit] = await Promise.all([
            import("@/integrations/supabase/client.server"),
            import("@/lib/store-credit"),
          ]);
          const { data: g } = await supabaseAdmin
            .from("credit_grants")
            .select("id, remaining, expires_at, credit_wallets(code)")
            .eq("order_id", data.orderId)
            .eq("status", "active")
            .is("ready_notified_at", null)
            .gt("remaining", 0)
            .maybeSingle();
          const code = (g?.credit_wallets as { code?: string } | null)?.code;
          if (g && code) {
            creditReady = {
              id: g.id,
              amount: Number(g.remaining),
              expiresOn: g.expires_at ? credit.creditDate(g.expires_at) : null,
              href: credit.creditUrl(code),
            };
          }
          // Kupac bez e-maila: vlasnik dobija WhatsApp link u Telegramu.
          if (creditReady && !o?.customer_email) {
            const { runCreditMessages } = await import("@/lib/store-credit.server");
            await runCreditMessages({ orderId: data.orderId, readyOnly: true });
            creditReady = null;
          }
        }
        if (o?.customer_email) {
          const [{ sendTemplateEmail }, { orderEmailExtras }] = await Promise.all([
            import("@/lib/email-templates/send-email"),
            import("@/lib/email-templates/catalog.server"),
          ]);
          // Artikli sa slikama, iznosi i preporuke, kao u potvrdi porudžbine.
          const { items, recommendations } = await orderEmailExtras(
            context.supabase,
            o.customer_order_items ?? [],
            `status-${data.status}`,
          );
          const mail = await sendTemplateEmail("order-status", o.customer_email, {
            templateData: {
              name: o.customer_name,
              orderNumber: o.order_number,
              status: data.status,
              items,
              recommendations,
              subtotal: Number(o.subtotal),
              discount: Number(o.discount),
              promoCode: o.promo_code,
              creditUsed: Number(o.credit_used ?? 0),
              creditReady,
              shipping: Number(o.shipping_cost),
              total: Number(o.total),
              address: [
                o.shipping_address,
                [o.shipping_postal, o.shipping_city].filter(Boolean).join(" "),
              ]
                .filter(Boolean)
                .join(", "),
              phone: o.customer_phone,
              orderedAt: o.created_at,
              shippingMethod: o.shipping_method,
              pickupPoint: o.pickup_point,
            },
            idempotencyKey: `order-status-${data.orderId}-${data.status}`,
          });
          if (creditReady && mail.sent) {
            const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
            await supabaseAdmin
              .from("credit_grants")
              .update({ ready_notified_at: new Date().toISOString() })
              .eq("id", creditReady.id);
          }
        }
      } catch (e) {
        console.error("Order status email error", e);
      }
    }
    return { ok: true };
  });


// ===== AI autofill for product form =====
// Porudžbina ide na Poštin paketomat (ili se vraća na kurira).
// Kad je vlasnik označi, kupcu odmah ide e-mail podsetnik da paket preuzme na vreme.
// Podsetnik ide jednom; ponovo samo kad vlasnik izričito traži (resend).
export const setCustomerOrderPaketomat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        orderId: z.string().uuid(),
        paketomat: z.boolean(),
        pickupPoint: z.string().trim().max(200).optional(),
        resend: z.boolean().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const pickupPoint = data.pickupPoint?.trim() || null;
    const { data: o, error } = await context.supabase
      .from("customer_orders")
      .update({
        shipping_method: data.paketomat ? "paketomat" : "courier",
        pickup_point: data.paketomat ? pickupPoint : null,
      })
      .eq("id", data.orderId)
      .select(
        "id, order_number, customer_email, customer_name, customer_phone, pickup_point, paketomat_reminder_at, subtotal, discount, promo_code, shipping_cost, total, customer_order_items(product_id, product_name, product_sku, size, quantity, unit_price)",
      )
      .single();
    if (error) throw new Error(error.message);
    if (!data.paketomat) return { reminder: "none" as const };
    if (!o.customer_email) return { reminder: "no-email" as const };
    if (o.paketomat_reminder_at && !data.resend) {
      return { reminder: "already" as const, at: o.paketomat_reminder_at as string };
    }

    try {
      const [{ sendTemplateEmail }, { orderEmailExtras }] = await Promise.all([
        import("@/lib/email-templates/send-email"),
        import("@/lib/email-templates/catalog.server"),
      ]);
      const { items } = await orderEmailExtras(
        context.supabase,
        o.customer_order_items ?? [],
        "paketomat",
      );
      const sentAt = new Date().toISOString();
      const result = await sendTemplateEmail("order-paketomat", o.customer_email, {
        templateData: {
          name: o.customer_name,
          orderNumber: o.order_number,
          phone: o.customer_phone,
          pickupPoint: o.pickup_point,
          items,
          subtotal: Number(o.subtotal),
          discount: Number(o.discount),
          promoCode: o.promo_code,
          shipping: Number(o.shipping_cost),
          total: Number(o.total),
        },
        // Novi ključ za svako izričito ponovno slanje, isti za slučajni dupli klik.
        idempotencyKey: `order-paketomat-${o.id}-${data.resend ? sentAt.slice(0, 16) : "prvi"}`,
      });
      if (!result.sent) return { reminder: "not-configured" as const };
      await context.supabase
        .from("customer_orders")
        .update({ paketomat_reminder_at: sentAt })
        .eq("id", o.id);
      return { reminder: "sent" as const, at: sentAt };
    } catch (e) {
      console.error("Paketomat reminder email error", e);
      return { reminder: "error" as const };
    }
  });

export const aiFillProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ name: z.string().min(1).max(160), imagePath: z.string().max(500).nullable() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    // Radi sa svakim servisom koji govori OpenAI "chat completions" protokol
    // (OpenAI, OpenRouter, Google Gemini kroz OpenAI-kompatibilnu adresu...).
    //   AI_API_KEY   — ključ servisa (bez njega je dugme isključeno)
    //   AI_MODEL     — naziv modela kod tog servisa (model mora da čita slike)
    //   AI_BASE_URL  — podrazumevano https://api.openai.com/v1
    const key = process.env.AI_API_KEY;
    const model = process.env.AI_MODEL;
    if (!key || !model) {
      throw new Error("AI popunjavanje nije podešeno (AI_API_KEY i AI_MODEL). Podatke unesite ručno.");
    }
    const baseUrl = (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
    let imageUrl: string | null = null;
    if (data.imagePath) {
      if (/^https?:\/\//i.test(data.imagePath)) imageUrl = data.imagePath;
      else {
        const { data: s } = await context.supabase.storage.from("product-images").createSignedUrl(data.imagePath, 600);
        imageUrl = s?.signedUrl ?? null;
      }
    }
    const content: any[] = [{
      type: "text",
      text: `Naziv proizvoda: "${data.name}". Ti si copywriter za EXIT Denim, srpski brend muških farmerki. Na osnovu naziva${imageUrl ? " i fotografije" : ""} popuni podatke o proizvodu. Piši na srpskom latinicom, prirodno i premium, bez izmišljenih garancija. EXIT u 90% slučajeva koristi tkaninu 98% pamuk, 2% elastin, prosečne težine 12 oz — uvek koristi te vrednosti za materijal i težinu, osim ako naziv izričito kaže drugačije. Opis 2-3 kratke rečenice o kroju, izgledu i nošenju.`,
    }];
    if (imageUrl) content.push({ type: "image_url", image_url: { url: imageUrl } });
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content }],
        response_format: { type: "json_schema", json_schema: { name: "product", strict: true, schema: {
          type: "object", additionalProperties: false,
          required: ["category", "fit", "color", "fabric", "weight", "description"],
          properties: {
            category: { type: "string", enum: ["jeans", "chino", "cargo"] },
            fit: { type: "string", enum: ["Slim", "Regular Slim", "Relaxed", "Bootcut", "Flare", "Cargo", "Cropped"] },
            color: { type: "string", description: "boja na srpskom, npr. Tamno plava, Crna, Bez" },
            fabric: { type: "string", description: "podrazumevano: 98% pamuk, 2% elastin" },
            weight: { type: "string", description: "podrazumevano: 12 oz" },
            description: { type: "string" },
          },
        } } },
      }),
      signal: AbortSignal.timeout(45_000),
    });
    if (res.status === 429) throw new Error("Previše zahteva, pokušaj za minut.");
    if (res.status === 401 || res.status === 403) throw new Error("AI ključ nije ispravan (AI_API_KEY).");
    if (res.status === 402) throw new Error("Nema sredstava na AI nalogu.");
    if (!res.ok) throw new Error("AI greška: " + res.status);
    const completion = (await res.json()) as { choices?: { message?: { content?: string | null } }[] };
    const args = completion.choices?.[0]?.message?.content ?? "";
    if (!args) throw new Error("AI nije vratio podatke.");
    const out = JSON.parse(args) as {
      category: "jeans" | "chino" | "cargo";
      fit: "Slim" | "Regular Slim" | "Relaxed" | "Bootcut" | "Flare" | "Cargo" | "Cropped";
      color: string; fabric: string; weight: string; description: string;
    };
    // The name the admin types is authoritative for fit/category.
    const n = data.name.toLowerCase();
    if (/crop|kropovan|skraćen|skracen/.test(n)) out.fit = "Cropped";
    else if (/boot\s?cut|butkat/.test(n)) out.fit = "Bootcut";
    else if (/flare|fler/.test(n)) out.fit = "Flare";
    else if (/relax/.test(n)) out.fit = "Relaxed";
    else if (/cargo|kargo/.test(n)) out.fit = "Cargo";
    else if (/regular|ravna/.test(n)) out.fit = "Regular Slim";
    else if (/\bslim\b/.test(n)) out.fit = "Slim";
    if (/cargo|kargo/.test(n)) out.category = "cargo";
    else if (/chino|čino|cino/.test(n)) out.category = "chino";
    else if (/farmer|jeans|denim|teksas/.test(n)) out.category = "jeans";
    return out;
  });
