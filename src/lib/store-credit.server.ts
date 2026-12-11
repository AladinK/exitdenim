// Samo za server. Automatske poruke o store kreditu:
//  1. "Kredit je spreman" kad paket bude preuzet (status "Isporučena"),
//  2. podsetnik STORE_CREDIT.remindDaysBefore dana pre isteka.
//
// Kupcima sa e-mailom poruka ide sama (Resend, isto kao potvrde porudžbina). Kupci bez
// e-maila (e-mail u kasi nije obavezan) ne dobijaju ništa automatski, jer SMS, Viber i
// WhatsApp poruke koštaju; vlasnik za njih dobija spisak u Telegramu sa WhatsApp linkovima
// u kojima je poruka već napisana, pa je pošalje jednim dodirom.
//
// Pokreće ih ruta /api/kredit-podsetnik jednom dnevno (Vercel Cron) i administracija odmah
// pri promeni statusa. Svaki red se označi (ready_notified_at, reminded_at), pa nijedna
// poruka ne ide dvaput.
import { BRAND } from "@/lib/brand";
import { STORE_CREDIT, creditDate, creditUrl, dinars } from "@/lib/store-credit";

type Admin = (typeof import("@/integrations/supabase/client.server"))["supabaseAdmin"];

type GrantRow = {
  id: string;
  wallet_id: string;
  remaining: number;
  amount: number;
  expires_at: string | null;
  order_id: string | null;
  credit_wallets: {
    code: string;
    name: string | null;
    email: string | null;
    phone_key: string | null;
  } | null;
  customer_orders: { customer_email: string; customer_name: string; customer_phone: string } | null;
};

const GRANT_FIELDS =
  "id, wallet_id, remaining, amount, expires_at, order_id, credit_wallets(code, name, email, phone_key), customer_orders(customer_email, customer_name, customer_phone)";

function contactOf(g: GrantRow) {
  return {
    email: (g.customer_orders?.customer_email || g.credit_wallets?.email || "").trim(),
    name: g.customer_orders?.customer_name || g.credit_wallets?.name || "",
    phone: g.customer_orders?.customer_phone || g.credit_wallets?.phone_key || "",
    code: g.credit_wallets?.code ?? "",
  };
}

/** Stanje novčanika (za iznos u podsetniku: sav kredit koji kupac ima, ne samo jedan upis). */
async function walletBalance(sb: Admin, code: string) {
  const { data } = await sb.rpc("credit_wallet_state", { p_code: code });
  return Number(data?.[0]?.balance ?? 0);
}

/** WhatsApp link ka kupcu sa već napisanom porukom (vlasnik samo pritisne Pošalji). */
function waLink(phone: string, text: string): string | null {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = `381${digits.slice(1)}`;
  if (digits.length < 10 || digits.length > 15) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export type CreditJobResult = {
  ready: number;
  reminders: number;
  ownerList: number;
  errors: number;
};

/**
 * Šalje poruke koje čekaju. `orderId` ograničava na jednu porudžbinu (administracija);
 * bez njega obrađuje sve (dnevni posao).
 */
export async function runCreditMessages(
  opts: { orderId?: string; readyOnly?: boolean; now?: Date } = {},
): Promise<CreditJobResult> {
  const [{ supabaseAdmin: sb }, { sendTemplateEmail }] = await Promise.all([
    import("@/integrations/supabase/client.server"),
    import("@/lib/email-templates/send-email"),
  ]);
  const now = opts.now ?? new Date();
  const result: CreditJobResult = { ready: 0, reminders: 0, ownerList: 0, errors: 0 };
  const ownerLines: string[] = [];

  // 1. Kredit je spreman (aktiviran, a kupcu još nije javljeno).
  let readyQuery = sb
    .from("credit_grants")
    .select(GRANT_FIELDS)
    .eq("status", "active")
    .is("ready_notified_at", null)
    .gt("remaining", 0)
    .gt("expires_at", now.toISOString())
    .limit(100);
  if (opts.orderId) readyQuery = readyQuery.eq("order_id", opts.orderId);
  const { data: ready, error: readyErr } = await readyQuery;
  if (readyErr) throw new Error(readyErr.message);

  for (const g of (ready ?? []) as unknown as GrantRow[]) {
    const c = contactOf(g);
    const expiresOn = g.expires_at ? creditDate(g.expires_at) : null;
    try {
      if (c.email) {
        await sendTemplateEmail("credit-ready", c.email, {
          templateData: {
            name: c.name,
            amount: Number(g.remaining),
            expiresOn,
            href: creditUrl(c.code),
          },
          idempotencyKey: `credit-ready-${g.id}`,
        });
        result.ready++;
      } else {
        const text = `Zdravo${c.name ? ` ${c.name.split(" ")[0]}` : ""}, hvala na kupovini u EXIT Denim! Na tvom računu kod nas je ${dinars(Number(g.remaining))} za sledeću kupovinu, važi do ${expiresOn}. Iskoristi ovde: ${creditUrl(c.code)}`;
        const wa = waLink(c.phone, text);
        ownerLines.push(
          `🎁 ${esc(c.name || c.phone)}: kredit ${dinars(Number(g.remaining))} spreman, do ${expiresOn}` +
            (wa ? `\n<a href="${esc(wa)}">Pošalji na WhatsApp</a>` : ` (broj ${esc(c.phone)})`),
        );
        result.ownerList++;
      }
      await sb
        .from("credit_grants")
        .update({ ready_notified_at: now.toISOString() })
        .eq("id", g.id);
    } catch (error) {
      result.errors++;
      console.error(`[kredit] poruka "spreman" nije poslata (${g.id}):`, error);
    }
  }

  // 2. Podsetnik pred istek: jedan po novčaniku, sa ukupnim stanjem i najbližim rokom.
  if (!opts.readyOnly) {
    const until = new Date(now.getTime() + STORE_CREDIT.remindDaysBefore * 86_400_000);
    const { data: due, error: dueErr } = await sb
      .from("credit_grants")
      .select(GRANT_FIELDS)
      .eq("status", "active")
      .is("reminded_at", null)
      .gt("remaining", 0)
      .gt("expires_at", now.toISOString())
      .lte("expires_at", until.toISOString())
      .order("expires_at", { ascending: true })
      .limit(200);
    if (dueErr) throw new Error(dueErr.message);

    const byWallet = new Map<string, GrantRow[]>();
    for (const g of (due ?? []) as unknown as GrantRow[]) {
      byWallet.set(g.wallet_id, [...(byWallet.get(g.wallet_id) ?? []), g]);
    }
    for (const grants of byWallet.values()) {
      const first = grants[0];
      const c = contactOf(first);
      const expiresOn = first.expires_at ? creditDate(first.expires_at) : null;
      try {
        const balance = await walletBalance(sb, c.code);
        if (balance > 0) {
          if (c.email) {
            await sendTemplateEmail("credit-reminder", c.email, {
              templateData: { name: c.name, amount: balance, expiresOn, href: creditUrl(c.code) },
              idempotencyKey: `credit-reminder-${first.id}`,
            });
            result.reminders++;
          } else {
            const text = `Zdravo${c.name ? ` ${c.name.split(" ")[0]}` : ""}, tvojih ${dinars(balance)} kredita u EXIT Denim važi još do ${expiresOn}. Iskoristi ih ovde: ${creditUrl(c.code)}`;
            const wa = waLink(c.phone, text);
            ownerLines.push(
              `⏳ ${esc(c.name || c.phone)}: ${dinars(balance)} ističe ${expiresOn}` +
                (wa
                  ? `\n<a href="${esc(wa)}">Pošalji podsetnik na WhatsApp</a>`
                  : ` (broj ${esc(c.phone)})`),
            );
            result.ownerList++;
          }
        }
        await sb
          .from("credit_grants")
          .update({ reminded_at: now.toISOString() })
          .in(
            "id",
            grants.map((g) => g.id),
          );
      } catch (error) {
        result.errors++;
        console.error(`[kredit] podsetnik nije poslat (${first.id}):`, error);
      }
    }
  }

  if (ownerLines.length) {
    const { sendOwnerTelegram } = await import("@/lib/telegram.server");
    await sendOwnerTelegram(
      `<b>Kredit: kupci bez e-maila</b>\nOvima sajt ne može sam da pošalje poruku. Dodirni link i pošalji:\n\n${ownerLines.join("\n\n")}\n\n${esc(BRAND.name)}`,
    );
  }
  return result;
}
