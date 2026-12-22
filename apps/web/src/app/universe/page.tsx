import { UniverseClient } from "@/components/universe-client";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

export default function UniversePage() {
  return (
    <div className="cv-shell">
      <SiteHeader activePath="/universe" />
      <main id="main-content">
        <UniverseClient />
      </main>
      <SiteFooter />
    </div>
  );
}
