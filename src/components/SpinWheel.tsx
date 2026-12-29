import { lazy, Suspense, useEffect, useState } from "react";
import { track } from "@/lib/analytics";

const SpinWheelWindow = lazy(() => import("./SpinWheelWindow"));

/** Opens the spin-wheel modal from anywhere (e.g. the navbar link). */
export function openSpinWheel() {
  window.dispatchEvent(new Event("exit:open-wheel"));
  track("spin_wheel_open");
}

/** Točak vide samo prijavljeni kupci, pa se njegov kod učitava tek kad ga neko otvori. */
export function SpinWheel() {
  const [wanted, setWanted] = useState(false);
  useEffect(() => {
    const onOpen = () => setWanted(true);
    window.addEventListener("exit:open-wheel", onOpen);
    return () => window.removeEventListener("exit:open-wheel", onOpen);
  }, []);
  return wanted ? <Suspense fallback={null}><SpinWheelWindow /></Suspense> : null;
}
