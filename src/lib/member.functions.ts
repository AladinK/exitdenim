// Stanje popusta od 20% uz nalog (pravila: member.ts). Čita se na serveru, iz naloga i porudžbina.
import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { memberCode, memberCycle, memberStatus, type Member } from "@/lib/member";

export type MemberUser = Pick<User, "id" | "created_at" | "email_confirmed_at">;

/**
 * Popust za nalog `user`, za prikaz u korpi (getMember) i za naplatu (placeOrder). Ne baca grešku:
 * ako čitanje ne uspe, popusta nema, a porudžbina bez njega i dalje može da prođe.
 */
export async function loadMember(
  client: SupabaseClient<Database>,
  user: MemberUser,
): Promise<Member> {
  const now = Date.now();
  const base = { createdAt: user.created_at, confirmed: !!user.email_confirmed_at, now };
  try {
    // Uslov po korisniku stoji i ovde: admin i servisni klijent vide porudžbine svih kupaca.
    const [profile, orders] = await Promise.all([
      client.from("profiles").select("status, boutique_name").eq("id", user.id).maybeSingle(),
      client
        .from("customer_orders")
        .select("promo_code, status")
        .eq("user_id", user.id)
        .eq("promo_code", memberCode(memberCycle(user.created_at, now))),
    ]);
    const error = profile.error ?? orders.error;
    if (error) throw error;
    return memberStatus({ ...base, profile: profile.data, orders: orders.data ?? [] });
  } catch (error) {
    console.error(
      "[nalog] popust uz nalog nije pročitan:",
      (error as { message?: string } | null)?.message ?? error,
    );
    return { ...memberStatus({ ...base, profile: null, orders: [] }), retail: false, pct: 0 };
  }
}

/** Popust prijavljenog kupca. Radi pod njegovim pravima (RLS), bez servisnog ključa. */
export const getMember = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Member> => {
    // Datum pravljenja naloga i potvrda e-maila nisu u tokenu, pa se čita ceo nalog.
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const token = getRequestHeader("authorization")?.replace("Bearer ", "");
    const { data, error } = await context.supabase.auth.getUser(token);
    if (error || !data.user) throw new Error("Prijava je istekla. Prijavite se ponovo.");
    return loadMember(context.supabase, data.user);
  });
