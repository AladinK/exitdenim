import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { adviseProfile } from "@/lib/fit/advise.functions";
import {
  canAdvise,
  getProfile,
  getServerProfile,
  profileKey,
  resetProfile,
  subscribeProfile,
  updateProfile,
} from "@/lib/fit/profile";
import { resolveProduct, type StockedProduct } from "@/lib/fit/resolve";
import type { FitProfile, ProductAdvice, SizeAdvice } from "@/lib/fit/types";

/** Mere kupca, iste na svakoj strani. `ready` je false samo pre učitavanja sa uređaja. */
export function useFitProfile() {
  const profile = useSyncExternalStore(subscribeProfile, getProfile, getServerProfile);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return { profile, ready, known: canAdvise(profile), update: updateProfile, reset: resetProfile };
}

function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

export type RankedFit = SizeAdvice & { fit: string };

/**
 * Preporuka broja: jedan zahtev po promeni mera, za sve modele i krojeve odjednom. Broj, objašnjenje,
 * kartice i dugmad čitaju isti završen odgovor, pa ne mogu da se raziđu. Dok kupac menja mere
 * (`pending`), dugme koje prihvata preporuku mora da bude isključeno.
 */
export function useFitAdvice() {
  const { profile, ready, known: enough, update } = useFitProfile();
  const key = profileKey(profile);
  const settledKey = useSettled(key, 180);
  const settled = settledKey === key;
  const query = useQuery({
    queryKey: ["preporuka", key],
    queryFn: ({ signal }) => adviseProfile({ data: profile as FitProfile, signal }),
    enabled: ready && enough && settled,
    // Server je odgovorio „trenutno ne mogu“: to se ne pamti 10 minuta, nego sledeća strana pita opet.
    staleTime: (q) => (q.state.data?.ok === false ? 20_000 : 10 * 60_000),
    gcTime: 30 * 60_000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
  // Server kaže da podaci nisu dovoljni: traže se visina i težina, a ne „pokušaj ponovo“.
  const known = enough && !(settled && query.data?.ok === false && query.data.missing);
  const data = known && settled && query.data?.ok ? query.data : null;
  const pending = known && (!settled || query.isFetching) && !data;
  const failed =
    known && settled && !query.isFetching && (query.isError || query.data?.ok === false);

  const fits = useMemo<RankedFit[]>(
    () => data?.fits.map((f) => ({ fit: f.fit, ...data.results[f.result] })) ?? [],
    [data],
  );
  const forProduct = useCallback(
    (product: StockedProduct): ProductAdvice | null =>
      data ? resolveProduct(data, product) : null,
    [data],
  );
  return {
    profile,
    update,
    ready,
    known,
    pending,
    failed,
    retry: () => void query.refetch(),
    /** Završen odgovor za TRENUTNE mere, ili null. */
    data,
    fits,
    forProduct,
  };
}
