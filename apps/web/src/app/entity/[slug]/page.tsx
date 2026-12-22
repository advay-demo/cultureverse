import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EntityActions } from "@/components/entity-actions";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { fetchEntity } from "@/lib/api";

function formatRelType(raw: string): string {
  return raw
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

async function EntityContent({ slug }: { slug: string }) {
  const { data: entity, mode } = await fetchEntity(slug);
  if (!entity) notFound();

  const factual = entity.connections.filter((c) => c.isFactual);
  const inferred = entity.connections.filter((c) => !c.isFactual);
  const previewUrl =
    typeof entity.metadata?.previewUrl === "string" ? entity.metadata.previewUrl : null;

  const isLowResFairUse = Boolean(
    entity.artworkUrl?.includes("upload.wikimedia.org/wikipedia/en/"),
  );

  return (
    <>
      {/* Psycho Art-Book Spread (Gallery White left + full-bleed poster right!) */}
      <section className="artbook-spread">
        <div className="artbook-left">
          <div>
            <div className="artbook-top-index">
              <Link href="/explore" style={{ textDecoration: "underline" }}>
                ← Explore
              </Link>
              <span>{entity.kind.replace(/_/g, " ")}</span>
              <span>{entity.year ?? "ARCHIVE"}</span>
            </div>
            <h1 className="artbook-title">{entity.title}</h1>
            <p className="artbook-summary">
              {entity.summary ?? "Editorial entry inside the Cultureverse graph."}
            </p>
            <EntityActions
              entityId={entity.id}
              slug={entity.slug}
              title={entity.title}
              subtitle={entity.subtitle ?? entity.kind}
              artworkUrl={entity.artworkUrl}
              previewUrl={previewUrl}
              isLiveApi={mode === "live"}
            />
          </div>

          <dl className="artbook-dl">
            <div>
              <dt>Origin</dt>
              <dd>{entity.countryName ?? "Global"}</dd>
            </div>
            <div>
              <dt>Genres</dt>
              <dd>{entity.genres.join(" · ") || "—"}</dd>
            </div>
            <div>
              <dt>Moods</dt>
              <dd>{entity.moods.join(" · ") || "—"}</dd>
            </div>
            <div>
              <dt>Provenance</dt>
              <dd>{entity.provenance}</dd>
            </div>
            {entity.credits.length > 0 && (
              <div>
                <dt>Credits</dt>
                <dd>
                  {entity.credits.map((c, idx) => (
                    <span key={c.id}>
                      <Link href={`/entity/${c.person.slug}`} style={{ textDecoration: "underline" }}>
                        {c.person.title}
                      </Link>{" "}
                      ({c.role}){idx < entity.credits.length - 1 ? ", " : ""}
                    </span>
                  ))}
                </dd>
              </div>
            )}
          </dl>
        </div>

        <div
          className="artbook-right"
          style={
            isLowResFairUse
              ? {
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "3rem",
                  background: "radial-gradient(circle at 50% 45%, #202029, #09090d 85%)",
                }
              : undefined
          }
        >
          {entity.artworkUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={entity.artworkUrl}
              alt={entity.title}
              referrerPolicy="no-referrer"
              style={
                isLowResFairUse
                  ? {
                      width: "auto",
                      height: "auto",
                      maxWidth: "100%",
                      maxHeight: "520px",
                      objectFit: "contain",
                      boxShadow: "0 28px 60px rgba(0,0,0,0.65)",
                    }
                  : undefined
              }
            />
          ) : (
            <div className="g-poster-fallback" style={{ fontSize: "4rem" }}>
              {entity.title}
            </div>
          )}
        </div>
      </section>

      <section className="pg-band pg-band--museum">
        <p className="cv-kicker" style={{ color: "var(--cyan)" }}>
          [ FACTUAL THREADS — {factual.length} ]
        </p>
        <h2
          style={{
            fontFamily: "var(--display)",
            fontSize: "clamp(2.4rem, 5vw, 4.4rem)",
            margin: "0.5rem 0 1.5rem",
          }}
        >
          VERIFIED CONNECTIONS.
        </h2>
        <div className="conn-grid">
          {factual.map((conn) => (
            <article key={conn.relationshipId} className="conn-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="fact-tag fact-tag--factual">FACTUAL</span>
                <span className="pg-meta">{formatRelType(conn.relationshipType)}</span>
              </div>
              <h3 style={{ fontFamily: "var(--display)", fontSize: "1.6rem", margin: 0 }}>
                <Link href={`/entity/${conn.entity.slug}`}>{conn.entity.title}</Link>
              </h3>
              <p style={{ fontFamily: "var(--serif)", fontSize: "1.1rem", margin: 0, opacity: 0.85 }}>
                {conn.explanation}
              </p>
              <span className="pg-meta">
                {conn.provenance} · {Math.round(conn.confidence * 100)}%
              </span>
            </article>
          ))}
        </div>
      </section>

      {inferred.length > 0 && (
        <section className="pg-band" style={{ borderTop: "1px solid var(--hairline-dark)" }}>
          <p className="cv-kicker" style={{ color: "var(--amber)" }}>
            [ INFERRED ECHOES — {inferred.length} ]
          </p>
          <h2
            style={{
              fontFamily: "var(--display)",
              fontSize: "clamp(2.4rem, 5vw, 4.4rem)",
              margin: "0.5rem 0 1.5rem",
            }}
          >
            DISCOVERY BRIDGES.
          </h2>
          <div className="conn-grid">
            {inferred.map((conn) => (
              <article key={conn.relationshipId} className="conn-card conn-card--inferred">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span className="fact-tag fact-tag--inferred">INFERRED</span>
                  <span className="pg-meta">{formatRelType(conn.relationshipType)}</span>
                </div>
                <h3 style={{ fontFamily: "var(--display)", fontSize: "1.6rem", margin: 0 }}>
                  <Link href={`/entity/${conn.entity.slug}`}>{conn.entity.title}</Link>
                </h3>
                <p style={{ fontFamily: "var(--serif)", fontSize: "1.1rem", margin: 0, opacity: 0.85 }}>
                  {conn.explanation}
                </p>
                <span className="pg-meta">
                  {conn.provenance} · {Math.round(conn.confidence * 100)}%
                </span>
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

export default function EntityPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <div className="cv-shell">
      <SiteHeader activePath="/explore" />
      <main id="main-content">
        <Suspense fallback={<div className="pg-band"><p className="pg-meta">Loading dossier…</p></div>}>
          {params.then(({ slug }) => (
            <EntityContent slug={slug} />
          ))}
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
