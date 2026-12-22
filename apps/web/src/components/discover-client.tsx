"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAudioPlayer } from "./audio-player";

export function DiscoverClient() {
  const sp = useSearchParams();
  const { currentTrack, isPlaying, playTrack } = useAudioPlayer();

  const title = sp.get("title") ?? "Untitled";
  const kind = (sp.get("kind") ?? "MEDIA").replace(/_/g, " ");
  const sub = sp.get("sub") ?? "";
  const year = sp.get("year") ?? "";
  const source = sp.get("source") ?? "LIVE CATALOG";
  const art = sp.get("art");
  const isLowRes = sp.get("lowres") === "1";
  const summary = sp.get("summary") ?? "";
  const preview = sp.get("preview");
  const url = sp.get("url");

  const isThisPlaying = Boolean(preview && currentTrack?.previewUrl === preview && isPlaying);

  return (
    <section className="artbook-spread">
      <div className="artbook-left">
        <div>
          <div className="artbook-top-index">
            <Link href="/explore" style={{ textDecoration: "underline" }}>
              ← Explore
            </Link>
            <span>{kind}</span>
            <span>{year || source}</span>
          </div>
          <h1 className="artbook-title">{title}</h1>
          {sub ? (
            <p className="pg-meta" style={{ opacity: 0.72, margin: "0 0 1rem" }}>
              {sub}
            </p>
          ) : null}
          <p className="artbook-summary">
            {summary || "Live catalog work discovered across the Cultureverse search index."}
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem", marginTop: "1.6rem" }}>
            <Link
              href={`/rabbit-hole?q=${encodeURIComponent(title)}`}
              className="btn-cv btn-cv--dark"
            >
              Find Connections ↘
            </Link>
            {preview ? (
              <button
                type="button"
                className="btn-cv btn-cv--crimson"
                onClick={() =>
                  playTrack({
                    title,
                    subtitle: sub || kind,
                    previewUrl: preview,
                    artworkUrl: art,
                  })
                }
              >
                {isThisPlaying ? "❚❚ Pause Preview" : "▶ Play 30s Preview"}
              </button>
            ) : null}
            {url ? (
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="btn-cv btn-cv--ghost"
              >
                Open Source ↗
              </a>
            ) : null}
          </div>
        </div>

        <dl className="artbook-dl">
          <div>
            <dt>Type</dt>
            <dd>{kind}</dd>
          </div>
          <div>
            <dt>Source</dt>
            <dd>{source}</dd>
          </div>
          {year ? (
            <div>
              <dt>Year</dt>
              <dd>{year}</dd>
            </div>
          ) : null}
          {isLowRes ? (
            <div>
              <dt>Poster Note</dt>
              <dd>
                Framed at native Wikipedia fair-use resolution to avoid blur. Add{" "}
                <code>TMDB_API_READ_ACCESS_TOKEN</code> in <code>.env</code> for full HD cinema posters.
              </dd>
            </div>
          ) : null}
        </dl>
      </div>

      <div
        className="artbook-right"
        style={
          isLowRes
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
        {art ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={art}
            alt={title}
            referrerPolicy="no-referrer"
            style={
              isLowRes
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
          <div className="g-poster-fallback" style={{ fontSize: "3.5rem" }}>
            {title}
          </div>
        )}
      </div>
    </section>
  );
}
