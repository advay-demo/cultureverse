"use client";

import Link from "next/link";
import { useState } from "react";
import { getApiBaseUrl } from "@/lib/api";
import { useAudioPlayer } from "./audio-player";

export function EntityActions({
  entityId,
  slug,
  title,
  subtitle,
  artworkUrl,
  previewUrl,
  isLiveApi,
}: {
  entityId: string;
  slug: string;
  title: string;
  subtitle: string;
  artworkUrl: string | null;
  previewUrl: string | null;
  isLiveApi: boolean;
}) {
  const { playTrack } = useAudioPlayer();
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function saveStatus(status: "SAVED" | "CONSUMED") {
    if (!isLiveApi) {
      setMessage("Start Docker PostgreSQL + API and sign in on Universe to persist your library.");
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`${getApiBaseUrl()}/v1/me/library`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ entityId, status }),
      });
      if (res.status === 401) {
        setMessage("Sign in on Universe first to save items.");
      } else if (!res.ok) {
        setMessage("Could not update your library.");
      } else {
        setMessage(status === "CONSUMED" ? "Marked consumed in Cultural DNA." : "Saved to your library.");
      }
    } catch {
      setMessage("API unreachable.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ marginTop: "1.4rem" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.55rem" }}>
        <Link href={`/rabbit-hole?start=${encodeURIComponent(slug)}`} className="btn-cv btn-cv--dark">
          Cosmic Graph ↘
        </Link>
        {previewUrl ? (
          <button
            type="button"
            className="btn-cv btn-cv--crimson"
            onClick={() => playTrack({ title, subtitle, previewUrl, artworkUrl })}
          >
            ▶ Play Preview
          </button>
        ) : null}
        <button
          type="button"
          className="btn-cv btn-cv--ghost"
          disabled={busy}
          onClick={() => saveStatus("SAVED")}
        >
          Save +
        </button>
        <button
          type="button"
          className="btn-cv btn-cv--ghost"
          disabled={busy}
          onClick={() => saveStatus("CONSUMED")}
        >
          Consumed ✓
        </button>
      </div>
      {message && (
        <p className="pg-meta" style={{ marginTop: "0.65rem" }} role="status">
          {message}
        </p>
      )}
    </div>
  );
}
