// Slanje mejla podsetnika i odjava. Samo za server; učitavati dinamički iz rute ili server funkcije.

import { createHmac, timingSafeEqual } from "node:crypto";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { SendTemplateEmailOptions, SendTemplateEmailResult } from "@/lib/email-templates/send-email";
import { memberCode, memberCycle, memberRenewsAt } from "@/lib/member";
import {
  highestPrice,
  maxSaving,
  REMINDER_CYCLE_KEY,
  REMINDER_SETTING,
  reminderTicked,
  shouldRemind,
} from "@/lib/member-mail";

type Client = SupabaseClient<Database>;
const SITE = "https://www.exit.fashion";
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const PER_PAGE = 200;
/** Najviše mejlova po pokretanju; ostali stižu na red narednog dana (prozor je tri dana). */
export const MAX_PER_RUN = 100;

// ---------- potpis linka za odjavu ----------

export const unsubscribeSignature = (userId: string, secret: string) =>
  createHmac("sha256", `exit-odjava-20:${secret}`).update(userId.toLowerCase()).digest("hex");

export function validSignature(userId: string, signature: string, secret: string): boolean {
  if (!UUID.test(userId) || !/^[0-9a-f]{64}$/.test(signature)) return false;
  return timingSafeEqual(
    Buffer.from(signature, "hex"),
    Buffer.from(unsubscribeSignature(userId, secret), "hex"),
  );
}

const unsubscribeQuery = (userId: string, secret: string) =>
  new URLSearchParams({ u: userId, k: unsubscribeSignature(userId, secret) }).toString();

export type UnsubscribeResult = "ok" | "neispravno" | "greska";

/** Isključuje podsetnik na nalogu iz potpisanog linka. Ostali podaci naloga ostaju isti. */
export async function unsubscribe(
  sb: Client,
  secret: string,
  userId: string,
  signature: string,
): Promise<UnsubscribeResult> {
  if (!validSignature(userId, signature, secret)) return "neispravno";
  const { data, error } = await sb.auth.admin.getUserById(userId);
  // Obrisan nalog: nema kome da se šalje, pa je odjava već ispunjena.
  if (error?.status === 404) return "ok";
  if (error || !data.user) return "greska";
  const { error: saveError } = await sb.auth.admin.updateUserById(userId, {
    user_metadata: {
      ...data.user.user_metadata,
      mail_20: false,
      mail_20_at: new Date().toISOString(),
    },
  });
  return saveError ? "greska" : "ok";
}

// ---------- podešavanje i podaci ----------

/** Prekidač iz administracije. Greška, tabela koje nema ili red kog nema znače isključeno. */
export async function reminderEnabled(sb: Client): Promise<boolean> {
  try {
    const { data, error } = await (sb as any)
      .from("site_settings")
      .select("value")
      .eq("key", REMINDER_SETTING)
      .maybeSingle();
    return !error && data?.value === true;
  } catch {
    return false;
  }
}

export async function allUsers(sb: Client): Promise<User[]> {
  const users = new Map<string, User>();
  for (let page = 1; ; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: PER_PAGE });
    if (error) throw new Error(`Nalozi nisu učitani (${error.status ?? "mreža"}).`);
    for (const user of data.users) users.set(user.id, user);
    if (data.users.length < PER_PAGE) return [...users.values()];
  }
}

export async function reminderPrices(sb: Client): Promise<{ price: number; saving: number }> {
  const { data, error } = await sb
    .from("products_public")
    .select("retail, active")
    .eq("active", true)
    .order("retail", { ascending: false })
    .limit(1);
  if (error) throw new Error("Cene nisu učitane.");
  const products = (data ?? []) as { retail: number | null; active: boolean | null }[];
  return { price: highestPrice(products), saving: maxSaving(products) };
}

export const tickedCount = (users: User[]) => {
  const ticked = users.filter((u) => reminderTicked(u.user_metadata));
  return { ticked: ticked.length, confirmed: ticked.filter((u) => u.email_confirmed_at).length };
};

// ---------- dnevno slanje ----------

const inputOf = (user: User, now: number) => ({
  createdAt: user.created_at,
  confirmed: Boolean(user.email && user.email_confirmed_at),
  metadata: user.user_metadata,
  lastCycle: user.app_metadata?.[REMINDER_CYCLE_KEY] as number | undefined,
  now,
});

export type ReminderRun = {
  ukljuceno: boolean;
  poslato?: number;
  preskoceno?: number;
  neuspelo?: number;
  poruka?: string;
};

export async function runReminders(deps: {
  sb: Client;
  secret: string;
  send: (
    template: string,
    to: string,
    options: SendTemplateEmailOptions,
  ) => Promise<SendTemplateEmailResult>;
  /** Da li je slanje e-maila podešeno na hostingu. */
  mailReady: boolean;
  now?: number;
  /** Razmak između slanja, zbog ograničenja Resend-a na broj zahteva u sekundi. */
  pauseMs?: number;
}): Promise<ReminderRun> {
  const { sb, secret, send } = deps;
  const now = deps.now ?? Date.now();
  if (!(await reminderEnabled(sb))) return { ukljuceno: false };
  if (!deps.mailReady) return { ukljuceno: true, poslato: 0, poruka: "E-mail nije podešen." };

  const { price, saving } = await reminderPrices(sb);
  if (!saving) return { ukljuceno: true, poslato: 0, poruka: "Nema aktivnih modela sa cenom." };

  const due = (await allUsers(sb)).filter((u) => shouldRemind({ ...inputOf(u, now), profile: null }));
  const run = { ukljuceno: true, poslato: 0, preskoceno: 0, neuspelo: 0 };
  let failuresInRow = 0;

  for (const { id } of due) {
    if (run.poslato + run.neuspelo >= MAX_PER_RUN || failuresInRow >= 3) break;

    // Sveže stanje naloga neposredno pre slanja: možda se u međuvremenu odjavio.
    const [fresh, profile] = await Promise.all([
      sb.auth.admin.getUserById(id),
      sb.from("profiles").select("status, boutique_name").eq("id", id).maybeSingle(),
    ]);
    const user = fresh.data?.user;
    if (
      fresh.error ||
      !user?.email ||
      profile.error ||
      !shouldRemind({ ...inputOf(user, now), profile: profile.data })
    ) {
      run.preskoceno++;
      continue;
    }
    const cycle = memberCycle(user.created_at, now);

    // Ko je popust u ovom ciklusu već iskoristio, ne dobija poruku da „ponovo važi“.
    const used = await sb
      .from("customer_orders")
      .select("id")
      .eq("user_id", id)
      .eq("promo_code", memberCode(cycle))
      .neq("status", "cancelled")
      .limit(1);
    if (used.error || used.data.length) {
      run.preskoceno++;
      continue;
    }

    // Prvo zapis, pa slanje: prekid između ta dva koraka znači mejl manje, nikad dva ista.
    const previous = user.app_metadata?.[REMINDER_CYCLE_KEY] ?? null;
    const mark = (value: unknown) =>
      sb.auth.admin.updateUserById(id, {
        app_metadata: { ...user.app_metadata, [REMINDER_CYCLE_KEY]: value },
      });
    if ((await mark(cycle)).error) {
      run.preskoceno++;
      continue;
    }

    const query = unsubscribeQuery(id, secret);
    try {
      const result = await send("podsetnik-20", user.email, {
        templateData: {
          price,
          saving,
          until: memberRenewsAt(user.created_at, now).toISOString(),
          unsubscribeUrl: `${SITE}/odjava?${query}`,
        },
        idempotencyKey: `podsetnik-20-${id}-c${cycle}`,
        headers: {
          "List-Unsubscribe": `<${SITE}/api/podsetnik?${query}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      });
      if (!result.sent) throw Object.assign(new Error("nije podešeno"), { status: 400 });
      run.poslato++;
      failuresInRow = 0;
    } catch (error) {
      run.neuspelo++;
      failuresInRow++;
      const status = Number((error as { status?: number })?.status) || 0;
      // Bez adrese u zapisu. Siguran odbijen zahtev se vraća na red za sutra; kad ishod nije
      // poznat (prekid veze, greška servera, isti ključ), zapis ostaje da mejl ne ode dvaput.
      console.error(`[podsetnik 20%] slanje nije uspelo (${status || "bez odgovora"}).`);
      if (status >= 400 && status < 500 && status !== 409) await mark(previous);
    }
    if (deps.pauseMs) await new Promise((resolve) => setTimeout(resolve, deps.pauseMs));
  }
  return run;
}
