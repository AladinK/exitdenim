import { useCallback, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getCreditState } from "@/lib/store-credit.functions";
import { CREDIT_STORAGE_KEY, normalizeCreditCode } from "@/lib/store-credit";

function readCode(): string | null {
  try {
    const raw = localStorage.getItem(CREDIT_STORAGE_KEY);
    return raw ? normalizeCreditCode(JSON.parse(raw)?.code ?? "") : null;
  } catch {
    return null;
  }
}

/** Čuva kod novčanika na ovom uređaju (posle porudžbine ili sa linka iz e-maila). */
export function rememberCreditCode(code: string, { replace = true } = {}) {
  const normalized = normalizeCreditCode(code);
  if (!normalized) return;
  try {
    if (!replace && readCode()) return;
    localStorage.setItem(CREDIT_STORAGE_KEY, JSON.stringify({ code: normalized }));
    window.dispatchEvent(new Event("exit-kredit"));
  } catch {
    /* pregledač bez skladišta (privatni režim) */
  }
}

/**
 * Store kredit ovog uređaja: kod novčanika iz localStorage i njegovo stanje sa servera.
 * Bez sačuvanog koda ne šalje nijedan zahtev.
 */
export function useStoreCredit() {
  const [code, setCode] = useState<string | null>(null);
  const fetchState = useServerFn(getCreditState);
  const qc = useQueryClient();

  useEffect(() => {
    const sync = () => setCode(readCode());
    sync();
    window.addEventListener("exit-kredit", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("exit-kredit", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const query = useQuery({
    queryKey: ["store-credit", code],
    queryFn: () => fetchState({ data: { code: code! } }),
    enabled: Boolean(code),
    staleTime: 60_000,
    retry: false,
  });

  const refresh = useCallback(() => qc.invalidateQueries({ queryKey: ["store-credit"] }), [qc]);

  return {
    code,
    state: query.data ?? null,
    loading: query.isLoading && Boolean(code),
    refresh,
  };
}
