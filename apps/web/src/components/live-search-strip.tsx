"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import type { LiveCatalogItem } from "@/lib/live-catalog";
import { PosterCard } from "./poster-card";

const TABS = [
  { id: "all", label: "Everything" },
  { id: "movie", label: "Movies" },
  { id: "tv", label: "TV Shows" },
  { id: "album", label: "Albums" },
  { id: "song", label: "Songs" },
] as const;

export function LiveSearchStrip({ initialItems }: { initialItems: LiveCatalogItem[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("all");
  const [items, setItems] = useState<LiveCatalogItem[]>(initialItems);
  const [loading, setLoading] = useState(false);

  async function runQuery(q: string, nextTab: (typeof TABS)[number]["id"]) {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/catalog/search?q=${encodeURIComponent(q)}&type=${encodeURIComponent(nextTab)}`,
      );
      if (res.ok) {
        const json = (await res.json()) as { items?: LiveCatalogItem[] };
        setItems(json.items ?? []);
      }
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!query.trim()) {
      router.push("/explore");
      return;
    }
    void runQuery(query.trim(), tab);
  }

  return (
    <section className="live-strip" aria-labelledby="live-strip-heading">
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "1rem", alignItems: "center" }}>
        <p className="cv-kicker cv-kicker--red" id="live-strip-heading">
          [ LIVE UNIVERSAL CATALOG — MOVIES · TV · ALBUMS · SONGS ]
        </p>
        <Link href="/explore" className="cv-link">
          Full Search Index ↗
        </Link>
      </div>

      <form className="live-search-form" onSubmit={onSubmit}>
        <label htmlFor="home-live-search" className="sr-only">
          Search any movie, TV show, album, song, or artist
        </label>
        <input
          id="home-live-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search any movie, song, TV show, or album — e.g. Interstellar, Frank Ocean, Severance…"
        />
        <button type="submit" className="btn-cv btn-cv--crimson">
          {loading ? "Searching…" : "Search Live ↗"}
        </button>
      </form>

      <div className="pg-chips" role="group" aria-label="Filter live catalog">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`pg-chip ${tab === t.id ? "is-active" : ""}`}
            onClick={() => {
              setTab(t.id);
              void runQuery(query.trim(), t.id);
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="poster-strip">
        {items.slice(0, 12).map((item) => (
          <PosterCard
            key={item.id}
            title={item.title}
            subtitle={item.subtitle}
            kindLabel={item.kind.replace(/_/g, " ")}
            year={item.year}
            artworkUrl={item.artworkUrl}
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
