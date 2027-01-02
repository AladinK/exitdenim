import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { REMINDER_SETTING } from "@/lib/member-mail";

// Podešavanja sajta (tabela site_settings): čita i menja ih samo administrator.

async function assertAdmin(supabase: any, userId: string) {
  const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!data) throw new Error("Forbidden: admin only.");
}

/** Stanje mejla podsetnika: prekidač, broj naloga koji ga imaju uključen i iznosi za pregled teksta. */
export const getReminderSetting = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const [{ supabaseAdmin }, server] = await Promise.all([
      import("@/integrations/supabase/client.server"),
      import("@/lib/member-mail.server"),
    ]);
    const [setting, prices, users] = await Promise.all([
      (context.supabase as any)
        .from("site_settings")
        .select("value")
        .eq("key", REMINDER_SETTING)
        .maybeSingle(),
      server.reminderPrices(supabaseAdmin),
      server.allUsers(supabaseAdmin),
    ]);
    return {
      on: !setting.error && setting.data?.value === true,
      /** false dok tabela podešavanja nije napravljena u bazi. */
      ready: !setting.error,
      mailReady: Boolean(process.env.RESEND_API_KEY),
      ...prices,
      ...server.tickedCount(users),
    };
  });

export const setReminderSetting = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ on: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await (context.supabase as any).from("site_settings").upsert(
      {
        key: REMINDER_SETTING,
        value: data.on,
        updated_by: context.userId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" },
    );
    if (error) throw new Error(error.message);
    return { on: data.on };
  });
