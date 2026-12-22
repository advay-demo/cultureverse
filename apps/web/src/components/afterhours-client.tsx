"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import type { AfterhoursMoodSummary, AfterhoursResponse } from "@cultureverse/types";
import { fetchAfterhoursDiscovery } from "@/lib/api";
import type { LiveCatalogItem } from "@/lib/live-catalog";
import { PosterCard } from "./poster-card";
import { DataSourceBadge } from "./site-chrome";

interface CustomVibeResponse {
  vibe: string;
  interpretedTags: string[];
  matchedMoods: string[];
  curatedMatches: {
    slug: string;
    title: string;
    subtitle: string;
    kind: string;
    year: number | null;
    summary: string;
    artworkUrl: string | null;
    isLowResPoster: boolean;
    previewUrl: string | null;
    score: number;
    reasons: string[];
  }[];
  liveItems: LiveCatalogItem[];
}

const EXAMPLE_VIBES = [
  "lonely train ride in the rain",
  "neon Tokyo at 2am",
  "cozy Paris coffee shop",
  "dark surreal mystery in the woods",
  "summer road trip nostalgia",
];

export function AfterhoursClient({
  initialMoods,
  initialDiscovery,
  initialMode,
}: {
  initialMoods: AfterhoursMoodSummary[];
  initialDiscovery: AfterhoursResponse;
  initialMode: "live" | "preview";
}) {
  const [selectedSlug, setSelectedSlug] = useState(initialDiscovery.mood.slug);
  const [discovery, setDiscovery] = useState(initialDiscovery);
  const [mode, setMode] = useState<"live" | "preview">(initialMode);
  const [loading, setLoading] = useState(false);

  // Custom free-text vibe state
  const [vibeInput, setVibeInput] = useState("");
  const [customResult, setCustomResult] = useState<CustomVibeResponse | null>(null);
  const [searchingVibe, setSearchingVibe] = useState(false);

  async function selectMood(slug: string) {
    setCustomResult(null);
    setSelectedSlug(slug);
    if (slug === initialDiscovery.mood.slug) {
      setDiscovery(initialDiscovery);
      setMode(initialMode);
      setLoading(false);
      return;
    }
    setLoading(true);
    const res = await fetchAfterhoursDiscovery(slug);
    setDiscovery(res.data);
    setMode(res.mode);
    setLoading(false);
  }

  async function searchCustomVibe(raw: string) {
    const trimmed = raw.trim();
    if (!trimmed) return;
    setVibeInput(trimmed);
    setSearchingVibe(true);
    try {
      const res = await fetch(`/api/catalog/vibe?vibe=${encodeURIComponent(trimmed)}`);
      if (res.ok) {
        setCustomResult((await res.json()) as CustomVibeResponse);
      }
    } finally {
      setSearchingVibe(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void searchCustomVibe(vibeInput);
  }

  return (
    <>
      <section className="pg-hero">
        <div className="pg-hero-top">
          <p className="cv-kicker cv-kicker--red">[ AFTERHOURS / DESCRIBE ANY VIBE ]</p>
          <DataSourceBadge mode={customResult ? "live" : mode} label={customResult ? "LIVE VIBE MATCH" : undefined} />
        </div>
        <h1>
          AFTER<em>hours.</em>
        </h1>
        <p className="pg-lead">
          Describe any atmosphere in your own words — or pick a curated mood below. We show the
          exact keywords, scores, and cross-media picks across movies, TV, albums, songs, and books.
        </p>

        <form
          onSubmit={onSubmit}
          className="calm-search"
          style={{ margin: "2rem 0 0", maxWidth: "46rem" }}
        >
          <label htmlFor="custom-vibe-input" className="sr-only">
            Describe the vibe you want
          </label>
          <input
            id="custom-vibe-input"
            value={vibeInput}
            onChange={(e) => setVibeInput(e.target.value)}
            placeholder="Describe your vibe — e.g. lonely train ride in the rain…"
            autoComplete="off"
          />
          <button type="submit" className="btn-cv btn-cv--crimson" disabled={searchingVibe}>
            {searchingVibe ? "Matching…" : "Match Vibe ↗"}
          </button>
        </form>

        <div className="calm-starters" style={{ justifyContent: "flex-start", marginTop: "1rem" }}>
          <span>Try:</span>
          {EXAMPLE_VIBES.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => void searchCustomVibe(example)}
              style={{
                background: "transparent",
                border: 0,
                borderBottom: "1px solid rgba(244,243,239,0.3)",
                color: "var(--ink-light)",
                fontFamily: "var(--mono)",
                fontSize: "0.58rem",
                letterSpacing: "0.06em",
                padding: "0 0 2px",
                textTransform: "uppercase",
              }}
            >
              {example}
            </button>
          ))}
        </div>
      </section>

      <section className="pg-band pg-band--museum">
        <div className="pg-chips" role="tablist" aria-label="Curated mood presets">
          {initialMoods.map((mood) => (
            <button
              key={mood.slug}
              type="button"
              role="tab"
              aria-selected={!customResult && selectedSlug === mood.slug}
              className={`pg-chip ${!customResult && selectedSlug === mood.slug ? "is-active" : ""}`}
              onClick={() => void selectMood(mood.slug)}
            >
              {mood.label} ({mood.entityCount})
            </button>
          ))}
          {customResult ? (
            <button
              type="button"
              className="pg-chip"
              onClick={() => {
                setCustomResult(null);
                setVibeInput("");
              }}
            >
              Clear custom vibe ✕
            </button>
          ) : null}
        </div>

        {customResult ? (
          <div>
            <div style={{ borderBottom: "1px solid var(--hairline-dark)", paddingBottom: "1.4rem", marginBottom: "2rem" }}>
              <p className="cv-kicker cv-kicker--red">[ YOUR VIBE ]</p>
              <h2 style={{ fontFamily: "var(--serif)", fontStyle: "italic", fontSize: "clamp(2rem, 4.5vw, 3.4rem)", margin: "0.4rem 0 0.85rem" }}>
                &ldquo;{customResult.vibe}&rdquo;
              </h2>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", alignItems: "center" }}>
                <span className="pg-meta">Mapped signals →</span>
                {customResult.interpretedTags.map((tag) => (
                  <span key={tag} className="fact-tag fact-tag--factual">
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {customResult.curatedMatches.length > 0 ? (
              <div style={{ marginBottom: "3rem" }}>
                <p className="cv-kicker" style={{ marginBottom: "1.1rem" }}>
                  Curated Graph Matches ({customResult.curatedMatches.length})
                </p>
                <div className="pg-poster-grid">
                  {customResult.curatedMatches.map((item) => (
                    <PosterCard
                      key={item.slug}
                      title={item.title}
                      subtitle={`${item.score}/100 · ${item.reasons.join(" · ")}`}
                      kindLabel={item.kind.replace(/_/g, " ")}
                      year={item.year}
                      artworkUrl={item.artworkUrl}
                      isLowResPoster={item.isLowResPoster}
                      previewUrl={item.previewUrl}
                      square={item.kind === "ALBUM" || item.kind === "TRACK"}
                      href={`/entity/${item.slug}`}
                    />
                  ))}
                </div>
              </div>
            ) : null}

            <p className="cv-kicker" style={{ marginBottom: "1.1rem" }}>
              Live Movies, Songs, Albums, TV &amp; Books ({customResult.liveItems.length})
            </p>
            <div className="pg-poster-grid">
              {customResult.liveItems.map((item) => (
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
          </div>
        ) : (
          <>
            <p className="pg-meta" style={{ marginBottom: "1.25rem" }}>
              {loading
                ? "Re-scoring mood field…"
                : `${discovery.items.length} works · ${discovery.mood.description}`}
            </p>

            {discovery.items.map((item, idx) => {
              const isLowRes = Boolean(
                item.entity.artworkUrl?.includes("upload.wikimedia.org/wikipedia/en/"),
              );
              return (
                <article key={item.entity.id} className="ah-row">
                  <div className="ah-score">
                    <span className="pg-meta">#{String(idx + 1).padStart(2, "0")}</span>
                    <strong>{item.score}</strong>
                    <span className="pg-meta">/ 100</span>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "92px 1fr", gap: "1.2rem", alignItems: "start" }}>
                    <Link
                      href={`/entity/${item.entity.slug}`}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        aspectRatio: "2/3",
                        overflow: "hidden",
                        background: "#141419",
                        padding: isLowRes ? "6px" : 0,
                      }}
                    >
                      {item.entity.artworkUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.entity.artworkUrl}
                          alt={item.entity.title}
                          referrerPolicy="no-referrer"
                          style={{
                            width: isLowRes ? "auto" : "100%",
                            height: isLowRes ? "auto" : "100%",
                            maxWidth: "100%",
                            maxHeight: "100%",
                            objectFit: isLowRes ? "contain" : "cover",
                          }}
                        />
                      ) : null}
                    </Link>
                    <div>
                      <p className="pg-meta" style={{ margin: "0 0 0.3rem" }}>
                        {item.entity.kind.replace(/_/g, " ")}
                        {item.entity.year ? ` · ${item.entity.year}` : ""}
                        {item.entity.countryName ? ` · ${item.entity.countryName}` : ""}
                      </p>
                      <h3 style={{ fontFamily: "var(--display)", fontSize: "2rem", lineHeight: 0.92, margin: "0 0 0.55rem" }}>
                        <Link href={`/entity/${item.entity.slug}`}>{item.entity.title}</Link>
                      </h3>
                      {item.entity.summary ? (
                        <p style={{ fontFamily: "var(--serif)", fontSize: "1.12rem", lineHeight: 1.35, margin: "0 0 0.7rem", opacity: 0.84 }}>
                          {item.entity.summary}
                        </p>
                      ) : null}
                      <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                        {item.reasons.map((r) => (
                          <span key={r} className="fact-tag fact-tag--factual">
                            {r}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    {item.breakdown.map((part) => (
                      <div key={part.factor} className="meter-row" title={part.detail}>
                        <label>{part.label}</label>
                        <div className="meter-track">
                          <div
                            className="meter-fill"
                            style={{ width: `${Math.round((part.points / part.maxPoints) * 100)}%` }}
                          />
                        </div>
                        <span className="meter-val">
                          {part.points}/{part.maxPoints}
                        </span>
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </>
        )}
      </section>
    </>
  );
}
