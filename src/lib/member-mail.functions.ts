import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { UnsubscribeResult } from "@/lib/member-mail.server";

/** Javno: odjava sa podsetnika preko potpisanog linka iz mejla (dugme na /odjava). */
export const unsubscribeReminder = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ u: z.string().max(64), k: z.string().max(128) }).parse(d))
  .handler(async ({ data }): Promise<{ result: UnsubscribeResult }> => {
    try {
      const [{ supabaseAdmin }, { requireAdminConfig }, { unsubscribe }] = await Promise.all([
        import("@/integrations/supabase/client.server"),
        import("@/integrations/supabase/env"),
        import("@/lib/member-mail.server"),
      ]);
      return { result: await unsubscribe(supabaseAdmin, requireAdminConfig().key, data.u, data.k) };
    } catch {
      console.error("[podsetnik 20%] odjava nije uspela.");
      return { result: "greska" };
    }
  });
