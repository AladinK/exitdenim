import type { ReactNode } from "react";
import { Navbar } from "./Navbar";
import { PullZipper } from "./PullZipper";
import { CheckoutFooter, Footer } from "./Footer";

/**
 * Okvir stranica prodavnice. Korpa i kasa dobijaju sažet podnožje (firma, uslovi, kontakt), da
 * kupca pri kupovini ne odvlači spisak svih stranica sajta.
 */
export function Layout({
  children,
  footer = "full",
}: {
  children: ReactNode;
  footer?: "full" | "compact";
}) {
  return (
    <div className="storefront min-h-screen flex flex-col">
      <Navbar />
      <PullZipper>
        <main id="main-content" className="exit-page-content flex-1 pb-0">
          {children}
        </main>
      </PullZipper>
      {footer === "compact" ? <CheckoutFooter /> : <Footer />}
    </div>
  );
}
