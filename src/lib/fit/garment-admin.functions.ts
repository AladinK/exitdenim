// Mere gotovih komada za administraciju: spisak, upis i brisanje. Poslovna tajna, pa ih dobija samo
// prijavljen admin; kupcu i javnim stranama ove funkcije ne služe. Greška baze se nikad ne
// prosleđuje niti loguje u celini, jer bi mogla da sadrži red sa merama.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { MEASURES, STATUSES, rowKey, rowProblems, type GarmentInput } from "./garment-rows";
import type { GarmentRow, MeasureStatus } from "./types";

/** Migracija sa merama još nije primenjena (prvo objavljivanje posle odobrenja). */
type Waiting = { available: false };
export type GarmentList = Waiting | { available: true; version: number; rows: GarmentRow[] };
export type GarmentSaved =
  | Waiting
  | { available: true; stale: false; changed: number; version: number }
  /** Neko je u međuvremenu menjao mere: strana mora prvo da se osveži. */
  | { available: true; stale: true };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function assertAdmin(supabase: any, userId: string) {
  const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!data) throw new Error("Forbidden: admin role required.");
}

async function adminClient() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

type DbError = { code?: string; message: string };
/** PGRST202: PostgREST ne poznaje funkciju, tj. migracija još nije primenjena. */
const notReady = (e: DbError | null) => e?.code === "PGRST202" || e?.code === "42883";
/** 22023 su naše poruke iz funkcije (bez mera); sve ostalo ostaje opšta rečenica. */
function fail(e: DbError, what: string): never {
  console.warn(`[mere] ${what} nije uspelo, kod ${e.code ?? "nepoznat"}`);
  throw new Error(e.code === "22023" ? e.message : `${what} nije uspelo. Pokušaj ponovo.`);
}

const text = (max: number) => z.string().trim().max(max).nullable();
const measures = Object.fromEntries(
  MEASURES.map((m) => [m.key, z.number().finite().nullable()]),
) as Record<(typeof MEASURES)[number]["key"], z.ZodNullable<z.ZodNumber>>;
const rowSchema = z.object({
  product_id: z.string().uuid().nullable(),
  pattern_id: z.string().trim().min(1).max(60),
  fit: text(60),
  size: z.string().trim().min(1).max(8),
  ...measures,
  composition: text(200),
  wash: text(120),
  batch: text(60),
  status: z.enum(STATUSES.map((s) => s.value) as [MeasureStatus, ...MeasureStatus[]]),
  measured_at: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
});

async function read(): Promise<GarmentList> {
  const { data, error } = await (await adminClient()).rpc("get_garment_measurements");
  if (notReady(error)) return { available: false };
  if (error) fail(error, "Čitanje mera");
  const { version, rows } = data as unknown as { version: number; rows: GarmentRow[] };
  return { available: true, version: Number(version), rows };
}

// POST i za čitanje: odgovor sa merama nikad ne sme da ostane u nekom kešu.
export const listGarmentMeasurements = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<GarmentList> => {
    await assertAdmin(context.supabase, context.userId);
    return read();
  });

export const saveGarmentMeasurements = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        /** Verzija koju je admin video kad je počeo da menja. */
        version: z.number().int().nonnegative(),
        rows: z.array(rowSchema).min(1).max(2000),
      })
      .parse(d),
  )
  .handler(async ({ data, context }): Promise<GarmentSaved> => {
    await assertAdmin(context.supabase, context.userId);
    const rows: GarmentInput[] = data.rows;
    for (const row of rows) {
      const problem = rowProblems(row).find((p) => p.level === "greska");
      if (problem) throw new Error(`Broj ${row.size}: ${problem.text}`);
    }
    if (new Set(rows.map(rowKey)).size !== rows.length)
      throw new Error("Isti kroj ili model i broj su upisani dva puta.");

    const now = await read();
    if (!now.available) return now;
    if (now.version !== data.version) return { available: true, stale: true };
    const { data: saved, error } = await (
      await adminClient()
    ).rpc("save_garment_measurements", {
      p_rows: rows as unknown as Json,
      p_user: context.userId,
    });
    if (notReady(error)) return { available: false };
    if (error) fail(error, "Čuvanje mera");
    const { changed, version } = saved as unknown as { changed: number; version: number };
    return { available: true, stale: false, changed: Number(changed), version: Number(version) };
  });

export const deleteGarmentMeasurement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<Waiting | { available: true; deleted: boolean }> => {
    await assertAdmin(context.supabase, context.userId);
    const { data: result, error } = await (
      await adminClient()
    ).rpc("delete_garment_measurement", { p_id: data.id, p_user: context.userId });
    if (notReady(error)) return { available: false };
    if (error) fail(error, "Brisanje mere");
    return { available: true, deleted: (result as unknown as { deleted: boolean }).deleted };
  });
