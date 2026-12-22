import { Suspense } from "react";
import { DiscoverClient } from "@/components/discover-client";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

export default function DiscoverPage() {
  return (
    <div className="cv-shell">
      <SiteHeader activePath="/explore" />
      <main id="main-content">
        <Suspense fallback={<div className="pg-band"><p className="pg-meta">Loading dossier…</p></div>}>
          <DiscoverClient />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
