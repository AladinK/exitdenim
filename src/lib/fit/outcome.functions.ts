// Odgovor kupca „Kako ti odgovaraju farmerke?“ i pregled tačnosti za admin. Baza ima samo funkcije
// za service role, pa se ovde proverava ko pita: kupac brojem porudžbine i kontaktom iz nje (isto
// kao lookupCustomerOrder), a admin ulogom.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { measureGaps, parseAccuracy, parseMeasureRows } from "./accuracy";
import {
  EXCHANGE_VALUES,
  PROBLEM_VALUES,
  VERDICT_VALUES,
  isOrderOwner,
  parseOutcomeItems,
} from "./outcome";
import type { WornPair } from "./types";

/** Tri para sa promenama staju u ovo; traženje tuđih porudžbina ne. */
const LIMIT = 40;
const WINDOW_MS = 10 * 60_000;

/**
 * Upis, promena ili brisanje (`verdict: null`) odgovora za jedan par iz isporučene porudžbine.
 * Pogrešan broj, pogrešan kontakt i neisporučena porudžbina dobijaju isti odgovor. Broj para se
 * čita iz porudžbine (posle zamene novi), nikad iz pregledača.
 */
export const saveFitFeedback = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        orderNumber: z.string().trim().min(4).max(40),
        email: z.string().trim().email().max(255).optional(),
        phone: z.string().trim().min(6).max(40).optional(),
        itemId: z.string().uuid(),
        verdict: z.enum(VERDICT_VALUES).nullable(),
        problem: z.enum(PROBLEM_VALUES).nullable(),
        /** Kupac je dodirnuo odgovor ispod rečenice o tome čemu služi i gde se čuva. */
        consent: z.literal(true),
      })
      .refine((v) => !!v.email || !!v.phone, "Potreban je email ili telefon")
      .parse(d),
  )
  .handler(async ({ data }): Promise<{ ok: false } | { ok: true; pair: WornPair }> => {
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const ip =
      (getRequestHeader("x-real-ip") ?? getRequestHeader("x-forwarded-for") ?? "")
        .split(",")[0]
        .trim() || "nepoznato";
    const { allow } = await import("@/lib/rate-limit.server");
    if (!allow(`ocena:${ip}`, LIMIT, WINDOW_MS)) return { ok: false };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("customer_orders")
      .select("id, status, customer_email, customer_phone")
      .eq("order_number", data.orderNumber)
      .limit(5);
    if (error) throw new Error("Odgovor trenutno ne može da se sačuva.");
    const order = (rows ?? []).find((o) => isOrderOwner(o, data));
    if (!order || order.status !== "delivered") return { ok: false };

    const { fitRpc } = await import("./outcome.server");
    const saved = await fitRpc(supabaseAdmin, "save_fit_feedback", {
      p_order: order.id,
      p_item: data.itemId,
      p_verdict: data.verdict,
      p_problem: data.problem,
      p_consent: data.consent,
    });
    const pair = saved.ok ? (saved.data as Record<string, unknown> | null) : null;
    if (!pair || typeof pair.product_id !== "string") return { ok: false };
    return {
      ok: true,
      pair: { productId: pair.product_id, fit: String(pair.fit ?? ""), size: String(pair.size) },
    };
  });

// --- Admin -------------------------------------------------------------------

// Ista provera kao u admin.functions.ts.
async function assertAdmin(
  supabase: { rpc: (name: "has_role", args: { _user_id: string; _role: "admin" }) => unknown },
  userId: string,
) {
  const { data } = (await supabase.rpc("has_role", { _user_id: userId, _role: "admin" })) as {
    data: boolean | null;
  };
  if (!data) throw new Error("Forbidden: admin role required.");
}

/**
 * Zbirna tačnost i modeli bez dovoljno mera. `null` umesto dela koji baza još nema (migracija nije
 * primenjena). Mere ostaju na serveru: u pregledač idu samo oznake brojeva koji nedostaju.
 */
export const adminFitAccuracy = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const [{ supabaseAdmin }, { fitRpc }] = await Promise.all([
      import("@/integrations/supabase/client.server"),
      import("./outcome.server"),
    ]);
    const [accuracy, measures, products] = await Promise.all([
      fitRpc(supabaseAdmin, "fit_accuracy"),
      fitRpc(supabaseAdmin, "get_garment_measurements"),
      supabaseAdmin
        .from("products")
        .select("id, sku, name, category, fit, sizes")
        .eq("active", true)
        .order("sort_order", { ascending: true }),
    ]);
    // Baza koja ima funkciju, a ne odgovara, nije isto što i „još nema podataka“.
    if (!accuracy.ok && !accuracy.missing) throw new Error("Tačnost trenutno nije dostupna.");
    const rows = measures.ok ? parseMeasureRows(measures.data) : null;
    return {
      accuracy: accuracy.ok ? parseAccuracy(accuracy.data) : null,
      gaps: rows && !products.error ? measureGaps(products.data ?? [], rows) : null,
      products: products.data?.length ?? 0,
    };
  });

/** Stavke jedne porudžbine za upis zamene. */
export const adminFitOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ orderNumber: z.string().trim().min(4).max(40) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const [{ supabaseAdmin }, { fitRpc }] = await Promise.all([
      import("@/integrations/supabase/client.server"),
      import("./outcome.server"),
    ]);
    const { data: order, error } = await supabaseAdmin
      .from("customer_orders")
      .select("id, order_number, status")
      .eq("order_number", data.orderNumber)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!order) return null;
    const read = await fitRpc(supabaseAdmin, "get_fit_outcomes", { p_order: order.id });
    return {
      orderNumber: order.order_number,
      status: order.status,
      items: read.ok ? parseOutcomeItems(read.data) : null,
    };
  });

/** Upis zamene za stavku; `reason: null` briše pogrešan upis. */
export const adminSetFitExchange = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        itemId: z.string().uuid(),
        reason: z.enum(EXCHANGE_VALUES).nullable(),
        /** `null`: kupac je vratio par i nije uzeo drugi. */
        toSize: z
          .string()
          .regex(/^[0-9A-Za-z/-]{1,8}$/)
          .nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const [{ supabaseAdmin }, { fitRpc }] = await Promise.all([
      import("@/integrations/supabase/client.server"),
      import("./outcome.server"),
    ]);
    const saved = await fitRpc(supabaseAdmin, "set_fit_exchange", {
      p_item: data.itemId,
      p_reason: data.reason,
      p_to_size: data.toSize,
    });
    if (!saved.ok || saved.data !== true) throw new Error("Zamena nije upisana.");
    return { ok: true };
  });
