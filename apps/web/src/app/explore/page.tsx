import { Suspense } from "react";
import { ExploreClient } from "@/components/explore-client";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

export default function ExplorePage() {
  return (
    <div className="cv-shell">
      <SiteHeader activePath="/explore" />
      <main id="main-content">
        <Suspense fallback={<div className="pg-band"><p className="pg-meta">Loading Explore…</p></div>}>
          <ExploreClient />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
