import Link from "next/link";
import { Suspense } from "react";
import { CapsuleCreator } from "@/components/capsule-creator";
import { DataSourceBadge, SiteFooter, SiteHeader } from "@/components/site-chrome";
import { fetchCapsule, fetchCapsules } from "@/lib/api";

async function CapsulesContent() {
  const { data: capsules, mode } = await fetchCapsules();
  const details = await Promise.all(capsules.map((c) => fetchCapsule(c.slug)));

  return (
    <>
      <section className="pg-hero pg-hero--gallery">
        <div className="pg-hero-top">
          <p className="cv-kicker cv-kicker--red">[ CULTURE CAPSULES / EDITIONS ]</p>
          <DataSourceBadge mode={mode} />
        </div>
        <h1>
          CULTURE <em>capsules.</em>
        </h1>
        <p className="pg-lead">
          Curated poster-collaged collections pairing cinema, albums, series, and notes like independent zine issues.
        </p>
      </section>

      <section className="pg-band pg-band--gallery">
        <div className="cap-grid">
          {capsules.map((capsule, i) => {
            const thumbs = (details[i]?.data?.items ?? [])
              .map((it) => it.entity.artworkUrl)
              .filter((url): url is string => Boolean(url))
              .slice(0, 4);
            return (
              <Link key={capsule.id} href={`/capsules/${capsule.slug}`} className="cap-card">
                <div className="cap-cover">
                  {thumbs.map((url, idx) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={`${capsule.id}-${idx}`} src={url} alt="" referrerPolicy="no-referrer" />
                  ))}
                  <div className="cap-cover-title">{capsule.coverText}</div>
                </div>
                <h3>{capsule.title}</h3>
                <p className="pg-meta" style={{ margin: "0 0 0.4rem" }}>
                  {capsule.curatorName} · {capsule.itemCount} items
                </p>
                <p style={{ fontFamily: "var(--serif)", fontSize: "1.08rem", margin: 0, opacity: 0.78 }}>
                  {capsule.description}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="pg-band" style={{ borderTop: "1px solid var(--hairline-dark)" }}>
        <p className="cv-kicker cv-kicker--red">[ NEW EDITION ]</p>
        <h2 style={{ fontFamily: "var(--display)", fontSize: "clamp(2.2rem, 5vw, 4rem)", margin: "0.5rem 0 1.5rem" }}>
          CURATE A CAPSULE.
        </h2>
        <CapsuleCreator isLiveApi={mode === "live"} />
      </section>
    </>
  );
}

export default function CapsulesPage() {
  return (
    <div className="cv-shell">
      <SiteHeader activePath="/capsules" />
      <main id="main-content">
        <Suspense fallback={<div className="pg-band"><p className="pg-meta">Loading capsules…</p></div>}>
          <CapsulesContent />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
