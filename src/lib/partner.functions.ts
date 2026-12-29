import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { BRAND } from "@/lib/brand";
import { deliverInquiry, inquirySchema, ownerNotice } from "@/components/partner/inquiry";

const inputSchema = inquirySchema.extend({
  /** Ključ pokušaja iz pregledača: isti upit poslat ponovo ne pravi nov red. */
  id: z.string().uuid(),
});

/** Resend prima i običan tekst, pa ovom obaveštenju ne treba šablon za e-mail. */
async function emailOwner(id: string, subject: string, text: string): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return false;
  const { splitAddresses } = await import("@/lib/email-templates/send-email");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `partner-inquiry-${id}`,
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || "EXIT Denim <porudzbine@exit.fashion>",
      to: splitAddresses(process.env.ORDER_NOTIFY_EMAIL || BRAND.email),
      subject,
      text,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Resend je odbio e-mail (${response.status})`);
  return true;
}

/** Upit butika za veleprodaju: tabela partner_inquiries, pa Telegram i e-mail vlasniku. */
export const sendPartnerInquiry = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => inputSchema.parse(d))
  .handler(async ({ data }): Promise<{ ok: true } | { ok: false; reason: "limit" | "down" }> => {
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const { allow } = await import("./rate-limit.server");
    const ip =
      (getRequestHeader("x-real-ip") ?? getRequestHeader("x-forwarded-for") ?? "")
        .split(",")[0]
        .trim() || "nepoznato";
    if (!allow(`upit-butika:${ip}`, 8, 10 * 60_000)) return { ok: false, reason: "limit" };

    const { id, ...inquiry } = data;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sendOwnerTelegram } = await import("./telegram.server");
    // Tabela još nije u generisanim tipovima (types.ts).
    const table = () => (supabaseAdmin as unknown as SupabaseClient).from("partner_inquiries");

    const ok = await deliverInquiry({
      save: async () => {
        const { error } = await table().insert({
          id,
          boutique_name: inquiry.boutique,
          city: inquiry.city,
          phone: inquiry.phone,
        });
        if (!error) return { alreadyNotified: false };
        if (error.code !== "23505") throw new Error(error.message);
        const { data: row } = await table().select("notified_at").eq("id", id).maybeSingle();
        return { alreadyNotified: Boolean(row?.notified_at) };
      },
      notify: [
        (saved) => sendOwnerTelegram(ownerNotice(inquiry, saved).telegram),
        (saved) => {
          const { subject, text } = ownerNotice(inquiry, saved);
          return emailOwner(id, subject, text);
        },
      ],
      markNotified: async () => {
        const { error } = await table()
          .update({ notified_at: new Date().toISOString() })
          .eq("id", id);
        if (error) throw new Error(error.message);
      },
      // Bez ličnih podataka u dnevniku servera.
      log: (message, error) => console.error(`[upit butika ${id}] ${message}`, error ?? ""),
    });
    return ok ? { ok: true } : { ok: false, reason: "down" };
  });
