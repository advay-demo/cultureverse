import { Suspense } from "react";
import { AfterhoursClient } from "@/components/afterhours-client";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { fetchAfterhoursDiscovery, fetchAfterhoursMoods } from "@/lib/api";

async function AfterhoursContent() {
  const moodsRes = await fetchAfterhoursMoods();
  const firstSlug = moodsRes.data[0]?.slug ?? "rainy-evening-in-tokyo";
  const discoveryRes = await fetchAfterhoursDiscovery(firstSlug);

  return (
    <AfterhoursClient
      initialMoods={moodsRes.data}
      initialDiscovery={discoveryRes.data}
      initialMode={discoveryRes.mode}
    />
  );
}

export default function AfterhoursPage() {
  return (
    <div className="cv-shell">
      <SiteHeader activePath="/afterhours" />
      <main id="main-content">
        <Suspense fallback={<div className="pg-band"><p className="pg-meta">Loading Afterhours…</p></div>}>
          <AfterhoursContent />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
