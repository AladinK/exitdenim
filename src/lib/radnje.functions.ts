import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { StoreNetwork } from "./radnje";

export type StoreAccess =
  { access: "approved"; network: StoreNetwork } | { access: "pending" | "rejected"; network: null };

/**
 * Spisak butika i podaci za strane radnji. Dobija ih samo odobren biznis nalog (ili admin);
 * prijavljen, a neodobren nalog dobija svoj status bez ijednog podatka o radnjama.
 */
export const getStoreNetwork = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<StoreAccess> => {
    const [{ data: profile, error }, { data: isAdmin }] = await Promise.all([
      context.supabase.from("profiles").select("status").eq("id", context.userId).maybeSingle(),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
    ]);
    if (!isAdmin && error) throw new Error(error.message);
    if (!isAdmin && profile?.status !== "approved") {
      return { access: profile?.status === "rejected" ? "rejected" : "pending", network: null };
    }
    const { STORE_CITIES, PLACES, STORE_MEDIA } = await import("./radnje.server");
    return {
      access: "approved",
      network: { cities: STORE_CITIES, places: PLACES, media: STORE_MEDIA },
    };
  });
