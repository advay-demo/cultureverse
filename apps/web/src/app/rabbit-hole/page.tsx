import { Suspense } from "react";
import { RabbitHoleExplorer } from "@/components/rabbit-hole-explorer";
import { SiteHeader } from "@/components/site-chrome";

export default function RabbitHolePage() {
  return (
    <div className="cv-shell">
      <SiteHeader activePath="/rabbit-hole" />
      <main id="main-content">
        <Suspense
          fallback={
            <div style={{ padding: "4rem 2rem", color: "#f4f3ef" }}>
              <p className="pg-meta">Initializing cosmic constellation…</p>
            </div>
          }
        >
          <RabbitHoleExplorer />
        </Suspense>
      </main>
    </div>
  );
}
