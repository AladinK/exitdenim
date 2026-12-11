import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { normalizeCreditCode, type CreditState } from "@/lib/store-credit";

/**
 * Stanje novčanika po kodu (kasa, korpa, stranica /kredit/<kod>). Vraća null za kod koji
 * ne postoji. Kod je dovoljno dug (31^8 kombinacija) da se ne može pogađati.
 */
export const getCreditState = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ code: z.string().trim().min(8).max(30) }).parse(d))
  .handler(async ({ data }): Promise<CreditState | null> => {
    const code = normalizeCreditCode(data.code);
    if (!code) return null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin.rpc("credit_wallet_state", { p_code: code });
    if (error) throw new Error(error.message);
    const row = rows?.[0];
    if (!row) return null;
    return {
      code,
      balance: Number(row.balance) || 0,
      pending: Number(row.pending) || 0,
      nextExpiry: row.next_expiry,
      nextExpiryAmount: Number(row.next_expiry_amount) || 0,
    };
  });
