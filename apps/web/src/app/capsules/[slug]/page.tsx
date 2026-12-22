import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PosterCard } from "@/components/poster-card";
import { DataSourceBadge, SiteFooter, SiteHeader } from "@/components/site-chrome";
import { fetchCapsule } from "@/lib/api";

async function CapsuleDetailContent({ slug }: { slug: string }) {
  const { data: capsule, mode } = await fetchCapsule(slug);
  if (!capsule) notFound();

  return (
    <>
      <section className="pg-hero">
        <div className="pg-hero-top">
          <Link href="/capsules" className="cv-kicker" style={{ textDecoration: "underline" }}>
            ← All Capsules
          </Link>
          <DataSourceBadge mode={mode} />
        </div>
        <h1>{capsule.title}</h1>
        <p className="pg-lead">{capsule.description}</p>
        <p className="pg-meta" style={{ marginTop: "1rem", color: "var(--crimson)", opacity: 1 }}>
          {capsule.curatorName} · {capsule.itemCount} items
        </p>
      </section>

      <section className="pg-band pg-band--gallery">
        <div className="pg-poster-grid">
          {capsule.items.map((item) => (
            <PosterCard
              key={item.id}
              title={item.entity.title}
              subtitle={item.note ?? item.entity.subtitle}
              kindLabel={`${String(item.position).padStart(2, "0")} / ${item.entity.kind.replace(/_/g, " ")}`}
              year={item.entity.year}
              artworkUrl={item.entity.artworkUrl}
              square={item.entity.kind === "ALBUM" || item.entity.kind === "TRACK"}
              href={`/entity/${item.entity.slug}`}
            />
          ))}
        </div>
      </section>
    </>
  );
}

export default function CapsuleDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <div className="cv-shell">
      <SiteHeader activePath="/capsules" />
      <main id="main-content">
        <Suspense fallback={<div className="pg-band"><p className="pg-meta">Loading capsule…</p></div>}>
          {params.then(({ slug }) => (
            <CapsuleDetailContent slug={slug} />
          ))}
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
