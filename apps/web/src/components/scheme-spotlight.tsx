"use client";

import { useAudioPlayer } from "./audio-player";

export interface SpotlightTrack {
  slug: string;
  title: string;
  subtitle: string;
  artworkUrl: string | null;
  previewUrl: string | null;
}

export function SchemeSpotlight({
  backdropUrl,
  tracks,
}: {
  backdropUrl: string | null;
  tracks: SpotlightTrack[];
}) {
  const { currentTrack, isPlaying, playTrack } = useAudioPlayer();

  return (
    <section className="scheme-section" aria-labelledby="scheme-heading">
      <p className="cv-kicker" style={{ marginBottom: "1rem" }}>
        [ SOUND &amp; CINEMA / SPOTLIGHT ]
      </p>
      <h2 className="scheme-display" id="scheme-heading">
        WE EXPLORE FROM THE
      </h2>
      <div className="scheme-frame">
        {backdropUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={backdropUrl} alt="Wong Kar-wai" referrerPolicy="no-referrer" />
        ) : null}
      </div>
      <h2 className="scheme-display">CULTURE WE LIVE.</h2>

      <div className="scheme-tracks">
        {tracks.map((track) => {
          const playing = Boolean(
            track.previewUrl && currentTrack?.previewUrl === track.previewUrl && isPlaying,
          );
          return (
            <button
              key={track.slug}
              type="button"
              className="scheme-track-btn"
              disabled={!track.previewUrl}
              onClick={() => {
                if (!track.previewUrl) return;
                playTrack({
                  title: track.title,
                  subtitle: track.subtitle,
                  previewUrl: track.previewUrl,
                  artworkUrl: track.artworkUrl,
                });
              }}
            >
              {track.artworkUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={track.artworkUrl} alt={track.title} referrerPolicy="no-referrer" />
              ) : (
                <span style={{ width: 46, height: 46, background: "#e51923", display: "block" }} />
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong>{track.title}</strong>
                <small>{track.subtitle}</small>
              </div>
              <span style={{ fontFamily: "var(--mono)", fontSize: "0.65rem", color: playing ? "#e51923" : "#f4f3ef" }}>
                {playing ? "❚❚" : track.previewUrl ? "▶" : "—"}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
