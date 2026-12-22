"use client";

import Link from "next/link";
import { useAudioPlayer } from "./audio-player";

export interface PosterCardProps {
  title: string;
  subtitle?: string | null;
  kindLabel: string;
  year?: number | null;
  artworkUrl?: string | null;
  /** When true, frames low-res posters sharply in a gallery mat instead of stretching them blurry. */
  isLowResPoster?: boolean;
  previewUrl?: string | null;
  href: string;
  square?: boolean;
  sourceLabel?: string;
  external?: boolean;
}

export function PosterCard({
  title,
  subtitle,
  kindLabel,
  year,
  artworkUrl,
  isLowResPoster = false,
  previewUrl,
  href,
  square = false,
  sourceLabel,
  external = false,
}: PosterCardProps) {
  const { currentTrack, isPlaying, playTrack } = useAudioPlayer();
  const isThisPlaying = Boolean(previewUrl && currentTrack?.previewUrl === previewUrl && isPlaying);

  const innerPoster = (
    <div
      className={`g-poster ${square ? "g-poster--square" : ""} ${isLowResPoster ? "g-poster--framed" : ""}`}
    >
      {artworkUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={artworkUrl}
          alt={title}
          referrerPolicy="no-referrer"
          loading="lazy"
        />
      ) : (
        <div
          className="g-poster-fallback"
          style={{
            background: "linear-gradient(155deg, #272731, #0b0b0f 78%)",
          }}
        >
          {title}
        </div>
      )}
      {previewUrl ? (
        <button
          type="button"
          className={`g-play-btn ${isThisPlaying ? "is-playing" : ""}`}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            playTrack({
              title,
              subtitle: subtitle ?? kindLabel,
              previewUrl,
              artworkUrl,
            });
          }}
          aria-label={isThisPlaying ? `Pause ${title}` : `Play preview of ${title}`}
        >
          {isThisPlaying ? "❚❚ Pause" : "▶ Play"}
        </button>
      ) : null}
    </div>
  );

  return (
    <article className="g-card">
      {external ? (
        <a href={href} target="_blank" rel="noreferrer">
          {innerPoster}
        </a>
      ) : (
        <Link href={href}>{innerPoster}</Link>
      )}
      <div className="g-meta">
        <span>{kindLabel}</span>
        <span>{year ?? sourceLabel ?? "—"}</span>
      </div>
      <h3>
        {external ? (
          <a href={href} target="_blank" rel="noreferrer">
            {title}
          </a>
        ) : (
          <Link href={href}>{title}</Link>
        )}
      </h3>
      {subtitle ? <p className="g-sub">{subtitle}</p> : null}
    </article>
  );
}
