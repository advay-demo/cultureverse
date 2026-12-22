"use client";

import Link from "next/link";
import { useState } from "react";
import type { LiveCatalogItem } from "@/lib/live-catalog";
import { PosterCard } from "./poster-card";

type ShelfKey = "tv" | "album" | "song" | "book" | "movie";

const LABELS: { key: ShelfKey; label: string }[] = [
  { key: "tv", label: "TV Shows" },
  { key: "album", label: "Albums" },
  { key: "song", label: "Songs" },
  { key: "book", label: "Books" },
  { key: "movie", label: "Movies" },
];

export function HomeShelf({ shelves }: { shelves: Record<ShelfKey, LiveCatalogItem[]> }) {
  const [active, setActive] = useState<ShelfKey>("tv");
  const items = shelves[active] ?? [];

  return (
    <section className="calm-shelf" aria-labelledby="shelf-heading">
      <div className="calm-shelf-head">
        <div>
          <p className="cv-kicker cv-kicker--red">[ BROWSE ALL MEDIA ]</p>
          <h2 id="shelf-heading">Real posters, covers &amp; playable audio.</h2>
        </div>
        <Link href="/explore" className="cv-link">
          Search Full Catalog ↗
        </Link>
      </div>

      <div className="pg-chips" role="tablist" aria-label="Media shelves">
        {LABELS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={active === tab.key}
            className={`pg-chip ${active === tab.key ? "is-active" : ""}`}
            onClick={() => setActive(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="calm-shelf-grid">
        {items.slice(0, 6).map((item) => (
          <PosterCard
            key={item.id}
            title={item.title}
            subtitle={item.subtitle}
            kindLabel={item.kind.replace(/_/g, " ")}
            year={item.year}
            artworkUrl={item.artworkUrl}
            isLowResPoster={item.isLowResPoster}
            previewUrl={item.previewUrl}
            sourceLabel={item.source}
            square={item.kind === "ALBUM" || item.kind === "TRACK"}
            href={item.href}
          />
        ))}
      </div>
    </section>
  );
}
