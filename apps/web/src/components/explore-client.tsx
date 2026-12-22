"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import type { SearchResponse } from "@cultureverse/types";
import { searchCatalog } from "@/lib/api";
import type { LiveCatalogItem } from "@/lib/live-catalog";
import { PosterCard } from "./poster-card";
import { DataSourceBadge } from "./site-chrome";

const MODES = [
  { id: "all", label: "Everything" },
  { id: "movie", label: "Movies" },
  { id: "tv", label: "TV Shows" },
  { id: "album", label: "Albums" },
  { id: "song", label: "Songs (Playable)" },
  { id: "artist", label: "Artists" },
  { id: "book", label: "Books" },
  { id: "graph", label: "Curated Graph" },
] as const;

export function ExploreClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const q = searchParams.get("q") ?? "";
  const urlKind = searchParams.get("kind") ?? "";
  const decade = searchParams.get("decade") ?? "";
  const country = searchParams.get("country") ?? "";
  const mood = searchParams.get("mood") ?? "";
  const genre = searchParams.get("genre") ?? "";
  const movement = searchParams.get("movement") ?? "";

  const defaultTab =
    country || decade || mood || genre || movement
      ? "graph"
      : urlKind === "MOVIE"
        ? "movie"
        : urlKind === "TV_SHOW"
          ? "tv"
          : urlKind === "ALBUM"
            ? "album"
            : urlKind === "TRACK"
              ? "song"
              : urlKind === "BOOK"
                ? "book"
                : "all";

  const [tab, setTab] = useState<(typeof MODES)[number]["id"]>(defaultTab);
  const [inputVal, setInputVal] = useState(q);
  const [debouncedQ, setDebouncedQ] = useState(q);

  // Sync instant debounced search as user types (300ms)
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQ(inputVal.trim()), 300);
    return () => clearTimeout(timer);
  }, [inputVal]);

  const activeQuery = debouncedQ;
  const requestKey = `${tab}|${activeQuery}|${decade}|${country}|${mood}|${genre}|${movement}`;

  const [state, setState] = useState<{
    loadedKey: string;
    liveItems: LiveCatalogItem[];
    graphData: SearchResponse | null;
    graphMode: "live" | "preview";
  }>({
    loadedKey: "",
    liveItems: [],
    graphData: null,
    graphMode: "preview",
  });

  const loading = state.loadedKey !== requestKey;

  useEffect(() => {
    let active = true;
    if (tab === "graph") {
      searchCatalog({
        q: activeQuery,
        decade: decade ? Number(decade) : undefined,
        country: country || undefined,
        mood: mood || undefined,
        genre: genre || undefined,
        movement: movement || undefined,
        limit: 40,
      }).then((res) => {
        if (!active) return;
        setState((prev) => ({
          ...prev,
          loadedKey: requestKey,
          graphData: res.data,
          graphMode: res.mode,
        }));
      });
    } else {
      fetch(`/api/catalog/search?q=${encodeURIComponent(activeQuery)}&type=${encodeURIComponent(tab)}`)
        .then((r) => r.json())
        .then((json: { items?: LiveCatalogItem[] }) => {
          if (!active) return;
          setState((prev) => ({
            ...prev,
            loadedKey: requestKey,
            liveItems: json.items ?? [],
          }));
        })
        .catch(() => {
          if (!active) return;
          setState((prev) => ({ ...prev, loadedKey: requestKey, liveItems: [] }));
        });
    }
    return () => {
      active = false;
    };
  }, [requestKey, tab, activeQuery, decade, country, mood, genre, movement]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = inputVal.trim();
    setDebouncedQ(trimmed);
    router.replace(`/explore${trimmed ? `?q=${encodeURIComponent(trimmed)}` : ""}`, {
      scroll: false,
    });
  }

  return (
    <>
      <section className="pg-hero">
        <div className="pg-hero-top">
          <p className="cv-kicker cv-kicker--red">[ SEARCH EVERYTHING ]</p>
          <DataSourceBadge
            mode={tab === "graph" ? state.graphMode : "live"}
            label={tab === "graph" ? undefined : "LIVE GLOBAL CATALOG"}
          />
        </div>
        <h1>
          EXPLORE <em>EVERYTHING.</em>
        </h1>
        <p className="pg-lead">
          Type any movie, TV show, album, song, artist, or book — results update live with real
          covers and playable 30-second song previews.
        </p>
      </section>

      <section className="pg-band pg-band--gallery">
        <form className="pg-search-bar" onSubmit={onSubmit}>
          <label htmlFor="explore-input" className="sr-only">
            Search movies, TV shows, albums, songs, artists, or books
          </label>
          <input
            id="explore-input"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            placeholder="Try Interstellar, Sholay, Breaking Bad, Frank Ocean, Murakami…"
            autoComplete="off"
          />
          <button type="submit" className="btn-cv btn-cv--dark">
            Search ↗
          </button>
        </form>

        <div className="pg-chips" role="tablist" aria-label="Catalog media type">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={tab === m.id}
              className={`pg-chip ${tab === m.id ? "is-active" : ""}`}
              onClick={() => setTab(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>

        {loading ? (
          <p className="pg-meta">Searching movies, shows, music &amp; books…</p>
        ) : tab === "graph" ? (
          state.graphData && state.graphData.items.length > 0 ? (
            <div className="pg-poster-grid">
              {state.graphData.items.map((item) => (
                <PosterCard
                  key={item.id}
                  title={item.title}
                  subtitle={item.subtitle ?? item.countryName}
                  kindLabel={item.kind.replace(/_/g, " ")}
                  year={item.year}
                  artworkUrl={item.artworkUrl}
                  isLowResPoster={item.kind === "MOVIE" || item.kind === "MOVEMENT"}
                  square={item.kind === "ALBUM" || item.kind === "TRACK"}
                  href={`/entity/${item.slug}`}
                />
              ))}
            </div>
          ) : (
            <div className="pg-banner">No curated graph entries matched those filters.</div>
          )
        ) : state.liveItems.length > 0 ? (
          <>
            <p className="pg-meta" style={{ marginBottom: "1.25rem" }}>
              {state.liveItems.length} live results{activeQuery ? ` for “${activeQuery}”` : ""}
            </p>
            <div className="pg-poster-grid">
              {state.liveItems.map((item) => (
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
                  square={item.kind === "ALBUM" || item.kind === "TRACK" || item.kind === "ORGANIZATION"}
                  href={item.href}
                />
              ))}
            </div>
          </>
        ) : (
          <div className="pg-banner">
            No live results returned for &ldquo;{activeQuery}&rdquo;. Try another title, creator, or media tab.
          </div>
        )}
      </section>
    </>
  );
}
