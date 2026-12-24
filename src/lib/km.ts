import { createContext, useContext, useEffect, useState } from "react";

// Cene u konvertibilnim markama na bosanskim stranama (vlasnik, 24. 12. 2026). KM je vezana za evro
// (1 € = 1,95583 KM), a dinar je prema evru gotovo nepromenjen, pa je dovoljan jedan kurs, koji se
// osvežava ovde. Iznos je preračun iz dinara: porudžbina na sajtu i dalje ide u dinarima.
export const RSD_PER_EUR = 117.79;
export const KM_RATE_DATE = "22. 12. 2026.";
const KM_PER_EUR = 1.95583;

export const toKm = (rsd: number) => Math.round(((Number(rsd) || 0) / RSD_PER_EUR) * KM_PER_EUR);
export const km = (rsd: number) => `${toKm(rsd).toLocaleString("sr-RS")} KM`;

/** Na stranama gradova i radnji u BiH cene na karticama modela idu prvo u KM. */
export const ShowKm = createContext(false);
export const useShowKm = () => useContext(ShowKm);

const KEY = "exit_km";

/** Zapamti (do zatvaranja kartice pregledača) da je kupac došao sa bosanske strane. */
export function useRememberKm(on: boolean) {
  useEffect(() => {
    if (!on) return;
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {
      /* bez skladišta kupac samo ne vidi KM na strani modela */
    }
  }, [on]);
}

/** Da li uz cenu u dinarima na strani modela da piše i iznos u KM. */
export function useCameFromBosnia() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    try {
      setOn(sessionStorage.getItem(KEY) === "1");
    } catch {
      /* ostaju samo dinari */
    }
  }, []);
  return on;
}
