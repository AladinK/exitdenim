import { useSyncExternalStore } from "react";
import { getProfile, subscribeProfile } from "@/lib/fit/profile";
import type { FitProfile } from "@/lib/fit/types";

type Plain = Exclude<
  {
    [K in keyof FitProfile]: FitProfile[K] extends string | number | null ? K : never;
  }[keyof FitProfile],
  undefined
>;

const nothing = () => null;

/** Jedno polje mera kupca. Dok se prevlači visina, ponovo se crta samo visina, a ne ceo obrazac. */
export function useFitField<K extends Plain>(key: K): FitProfile[K] {
  return useSyncExternalStore(
    subscribeProfile,
    () => getProfile()[key],
    nothing as () => FitProfile[K],
  );
}

/** Izvedena vrednost (tekst ili broj); crta se samo kad se ona zaista promeni. */
export function useFitPart<T extends string | number | boolean | null>(
  pick: (profile: FitProfile) => T,
  server: T,
): T {
  return useSyncExternalStore(
    subscribeProfile,
    () => pick(getProfile()),
    () => server,
  );
}
