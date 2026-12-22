import Link from "next/link";
import { Suspense } from "react";
import { DataSourceBadge, SiteFooter, SiteHeader } from "@/components/site-chrome";
import { fetchArchive } from "@/lib/api";

async function ArchiveContent() {
  const { data: archive, mode } = await fetchArchive();

  return (
    <>
      <section className="pg-hero">
        <div className="pg-hero-top">
          <p className="cv-kicker cv-kicker--red">[ MUSEUM ARCHIVE / INDEX ]</p>
          <DataSourceBadge mode={mode} />
        </div>
        <h1>
          THE <em>archive.</em>
        </h1>
        <p className="pg-lead">
          Navigate culture through countries, decades, genres, movements, creators, and chronology.
        </p>
      </section>

      <section className="pg-band pg-band--museum">
        <div className="facet-grid">
          <div className="facet-block">
            <h2>Countries</h2>
            <div className="facet-list">
              {archive.countries.map((c) => (
                <Link key={c.key} href={`/explore?country=${encodeURIComponent(c.key)}`}>
                  <span>{c.label}</span>
                  <strong>{c.count}</strong>
                </Link>
              ))}
            </div>
          </div>

          <div className="facet-block">
            <h2>Decades</h2>
            <div className="facet-list">
              {archive.decades.map((d) => (
                <Link key={d.key} href={`/explore?decade=${encodeURIComponent(d.key)}`}>
                  <span>{d.label}</span>
                  <strong>{d.count}</strong>
                </Link>
              ))}
            </div>
          </div>

          <div className="facet-block">
            <h2>Genres</h2>
            <div className="facet-list">
              {archive.genres.map((g) => (
                <Link key={g.key} href={`/explore?genre=${encodeURIComponent(g.key)}`}>
                  <span>{g.label}</span>
                  <strong>{g.count}</strong>
                </Link>
              ))}
            </div>
          </div>

          <div className="facet-block">
            <h2>Movements</h2>
            <div className="facet-list">
              {archive.movements.map((m) => (
                <Link key={m.key} href={`/explore?movement=${encodeURIComponent(m.key)}`}>
                  <span>{m.label}</span>
                  <strong>{m.count}</strong>
                </Link>
              ))}
            </div>
          </div>

          <div className="facet-block">
            <h2>Creators</h2>
            <div className="facet-list">
              {archive.creators.map((c) => (
                <Link key={c.key} href={`/entity/${encodeURIComponent(c.key)}`}>
                  <span>{c.label}</span>
                  <strong>{c.count}</strong>
                </Link>
              ))}
            </div>
          </div>
        </div>

        <div style={{ marginTop: "4rem", borderTop: "1px solid var(--hairline-dark)", paddingTop: "2.5rem" }}>
          <p className="cv-kicker cv-kicker--red">[ CHRONOLOGICAL SPINE ]</p>
          <div style={{ marginTop: "1.2rem", display: "grid", gap: "0.7rem" }}>
            {archive.timeline.map((item) => (
              <div key={item.slug} style={{ display: "flex", gap: "1.2rem", alignItems: "baseline", borderBottom: "1px solid rgba(255,255,255,0.08)", paddingBottom: "0.6rem" }}>
                <time style={{ color: "var(--crimson)", fontFamily: "var(--display)", fontSize: "1.4rem", minWidth: "3.5rem" }}>
                  {item.year}
                </time>
                <Link href={`/entity/${item.slug}`} style={{ fontFamily: "var(--serif)", fontSize: "1.3rem" }}>
                  {item.title}
                </Link>
                <span className="pg-meta" style={{ marginLeft: "auto" }}>
                  {item.kind.replace(/_/g, " ")}
                  {item.countryName ? ` · ${item.countryName}` : ""}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

export default function ArchivePage() {
  return (
    <div className="cv-shell">
      <SiteHeader activePath="/archive" />
      <main id="main-content">
        <Suspense fallback={<div className="pg-band"><p className="pg-meta">Loading archive…</p></div>}>
          <ArchiveContent />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
