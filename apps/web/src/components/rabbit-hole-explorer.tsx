"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import type { GraphEdge, GraphNode } from "@cultureverse/types";
import { useAudioPlayer } from "./audio-player";
import { CosmicConstellation } from "./cosmic-constellation";
import { DataSourceBadge } from "./site-chrome";

interface LiveGraphNode extends GraphNode {
  previewUrl?: string | null;
  source?: string;
  isLowResPoster?: boolean;
  sourceUrl?: string | null;
}

interface LiveGraphPayload {
  root: LiveGraphNode;
  nodes: LiveGraphNode[];
  edges: GraphEdge[];
  depth: number;
  truncated: boolean;
  cached: boolean;
  mode: string;
  tookMs: number;
}

const STARTER_SEEDS = [
  { label: "In the Mood for Love", start: "in-the-mood-for-love" },
  { label: "Blade Runner", start: "blade-runner" },
  { label: "Twin Peaks", start: "twin-peaks" },
  { label: "Spirited Away", start: "spirited-away" },
  { label: "Kid A", start: "kid-a" },
  { label: "Interstellar (Live)", q: "Interstellar" },
  { label: "Breaking Bad (Live)", q: "Breaking Bad" },
  { label: "Frank Ocean (Live)", q: "Frank Ocean" },
  { label: "Dune (Live)", q: "Dune" },
];

export function RabbitHoleExplorer() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { currentTrack, isPlaying, playTrack } = useAudioPlayer();

  const startSlug = searchParams.get("start") ?? "";
  const queryParam = searchParams.get("q") ?? "";
  const activeStart = startSlug || (!queryParam ? "in-the-mood-for-love" : "");

  const [depth, setDepth] = useState(2);
  const [factMode, setFactMode] = useState<"all" | "factual" | "inferred">("all");
  const [jumpInput, setJumpInput] = useState(queryParam);
  const [graph, setGraph] = useState<LiveGraphPayload | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [trail, setTrail] = useState<LiveGraphNode[]>([]);
  const [zoomCommand, setZoomCommand] = useState<{ token: number; action: "in" | "out" | "reset" }>();

  const requestKey = `${activeStart}|${queryParam}|${depth}|${factMode}`;
  const [loadedKey, setLoadedKey] = useState("");
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams({ depth: String(depth), factMode });
    if (queryParam) {
      qs.set("q", queryParam);
    } else if (activeStart) {
      qs.set("start", activeStart);
    }

    fetch(`/api/catalog/graph?${qs.toString()}`)
      .then((res) => res.json())
      .then((payload: LiveGraphPayload) => {
        if (!active || !payload?.root) return;
        setGraph(payload);
        setSelectedNodeId(payload.root.id);
        setSelectedEdgeId(null);
        setTrail((prev) =>
          prev.some((step) => step.title.toLowerCase() === payload.root.title.toLowerCase())
            ? prev
            : [...prev, payload.root],
        );
        setLoadedKey(requestKey);
      })
      .catch(() => {
        if (!active) return;
        setLoadedKey(requestKey);
      });

    return () => {
      active = false;
    };
  }, [activeStart, queryParam, depth, factMode, requestKey]);

  const selectedNode = useMemo(
    () => graph?.nodes.find((n) => n.id === selectedNodeId) ?? graph?.root ?? null,
    [graph, selectedNodeId],
  );
  const selectedEdge = useMemo(
    () => graph?.edges.find((e) => e.id === selectedEdgeId) ?? null,
    [graph, selectedEdgeId],
  );
  const connectedEdges = useMemo(() => {
    if (!graph || !selectedNode) return [];
    return graph.edges.filter(
      (e) => e.source === selectedNode.id || e.target === selectedNode.id,
    );
  }, [graph, selectedNode]);

  function openLiveTopic(title: string) {
    setJumpInput(title);
    router.push(`/rabbit-hole?q=${encodeURIComponent(title)}`);
  }

  function handleExpandNode(slug: string) {
    const target = graph?.nodes.find((n) => n.slug === slug);
    if (!target) return;
    if (target.source === "CURATED") {
      router.push(`/rabbit-hole?start=${encodeURIComponent(target.slug)}`);
    } else {
      openLiveTopic(target.title);
    }
  }

  function onJumpSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const term = jumpInput.trim();
    if (!term) return;
    openLiveTopic(term);
  }

  const isSelectedPlaying = Boolean(
    selectedNode?.previewUrl && currentTrack?.previewUrl === selectedNode.previewUrl && isPlaying,
  );

  return (
    <div className="cosmos-workspace">
      <div className="cosmos-stage">
        <div className="cosmos-hud">
          <form onSubmit={onJumpSearch} style={{ display: "flex", gap: "0.35rem", flex: "1 1 240px", maxWidth: "360px" }}>
            <input
              type="search"
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              placeholder="Map ANY movie, show, song, album, book…"
              style={{ flex: 1 }}
            />
            <button type="submit" className="btn-cv btn-cv--crimson" style={{ padding: "0.45rem 0.85rem" }}>
              Map ↗
            </button>
          </form>

          <select
            aria-label="Quick starter constellation"
            className="pg-select"
            value=""
            onChange={(e) => {
              const val = e.target.value;
              if (!val) return;
              if (val.startsWith("start:")) {
                router.push(`/rabbit-hole?start=${encodeURIComponent(val.slice(6))}`);
              } else {
                openLiveTopic(val.slice(2));
              }
            }}
          >
            <option value="">Starters…</option>
            {STARTER_SEEDS.map((s) => (
              <option key={s.label} value={s.start ? `start:${s.start}` : `q:${s.q}`}>
                {s.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Hop depth"
            className="pg-select"
            value={depth}
            onChange={(e) => setDepth(Number(e.target.value))}
          >
            <option value={1}>1 Hop</option>
            <option value={2}>2 Hops</option>
            <option value={3}>3 Hops</option>
          </select>

          <div className="segmented" role="group" aria-label="Filter link type">
            {(["all", "factual", "inferred"] as const).map((fm) => (
              <button
                key={fm}
                type="button"
                className={factMode === fm ? "is-active" : undefined}
                onClick={() => setFactMode(fm)}
              >
                {fm === "all" ? "All" : fm === "factual" ? "Factual" : "Inferred"}
              </button>
            ))}
          </div>

          <DataSourceBadge
            mode="live"
            label={graph?.mode === "live-universal" ? "Live graph" : "Curated + live"}
          />
        </div>

        <div className="cosmos-canvas-box">
          {graph ? (
            <CosmicConstellation
              nodes={graph.nodes}
              edges={graph.edges}
              selectedNodeId={selectedNodeId}
              selectedEdgeId={selectedEdgeId}
              onSelectNode={(id) => {
                setSelectedNodeId(id);
                setSelectedEdgeId(null);
              }}
              onExpandNode={handleExpandNode}
              onSelectEdge={(id) => setSelectedEdgeId(id || null)}
              zoomCommand={zoomCommand}
              height="100%"
            />
          ) : null}

          {loading ? (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "grid",
                placeItems: "center",
                background: "rgba(3,6,10,0.62)",
                pointerEvents: "none",
              }}
            >
              <p className="pg-meta" style={{ color: "var(--cyan)" }}>
                Mapping live connections…
              </p>
            </div>
          ) : null}

          <div className="cosmos-legend">
            <span>
              <i style={{ background: "#38bdf8" }} />
              Factual reference / credit
            </span>
            <span>
              <i style={{ background: "#f59e0b" }} />
              Inferred echo / cross-media
            </span>
            <span>Double-click ANY node to expand it live</span>
          </div>

          <div className="cosmos-zoom-controls" aria-label="Graph zoom controls">
            <button type="button" aria-label="Zoom in" onClick={() => setZoomCommand({ token: Date.now(), action: "in" })}>
              +
            </button>
            <button type="button" aria-label="Zoom out" onClick={() => setZoomCommand({ token: Date.now(), action: "out" })}>
              −
            </button>
            <button type="button" aria-label="Reset camera" onClick={() => setZoomCommand({ token: Date.now(), action: "reset" })}>
              ↺
            </button>
          </div>
        </div>
      </div>

      <aside className="cosmos-inspector" aria-live="polite">
        {selectedEdge ? (
          <>
            <span className={`fact-tag ${selectedEdge.isFactual ? "fact-tag--factual" : "fact-tag--inferred"}`}>
              {selectedEdge.isFactual ? "FACTUAL" : "INFERRED"} · {selectedEdge.label}
            </span>
            <h2>Connection Note</h2>
            <p style={{ fontFamily: "var(--serif)", fontSize: "1.2rem", lineHeight: 1.38, margin: 0 }}>
              {selectedEdge.explanation}
            </p>
            <p className="pg-meta">
              Source: {selectedEdge.provenance} · Confidence {Math.round(selectedEdge.confidence * 100)}%
            </p>
            <button type="button" className="btn-cv btn-cv--ghost" onClick={() => setSelectedEdgeId(null)}>
              ← Back to node
            </button>
          </>
        ) : selectedNode ? (
          <>
            <div
              className="cosmos-inspector-art"
              style={
                selectedNode.isLowResPoster
                  ? {
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: "1rem",
                      background: "radial-gradient(circle, #1f2430, #070a10 80%)",
                    }
                  : undefined
              }
            >
              {selectedNode.artworkUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={selectedNode.artworkUrl}
                  alt={selectedNode.title}
                  referrerPolicy="no-referrer"
                  style={
                    selectedNode.isLowResPoster
                      ? { width: "auto", height: "auto", maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }
                      : undefined
                  }
                />
              ) : (
                <div
                  className="g-poster-fallback"
                  style={{ background: "radial-gradient(circle at 30% 30%, #0e7490, #070a10 75%)" }}
                >
                  {selectedNode.title}
                </div>
              )}
            </div>
            <p className="pg-meta" style={{ margin: 0 }}>
              {selectedNode.kind.replace(/_/g, " ")} · {selectedNode.source ?? selectedNode.provenance}
              {selectedNode.year ? ` · ${selectedNode.year}` : ""}
            </p>
            <h2>{selectedNode.title}</h2>
            <p style={{ fontFamily: "var(--serif)", fontSize: "1.12rem", lineHeight: 1.35, margin: 0, opacity: 0.86 }}>
              {selectedNode.summary ?? "Double-click this node to map its universe."}
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
              {!selectedNode.isRoot && (
                <button
                  type="button"
                  className="btn-cv btn-cv--crimson"
                  onClick={() => handleExpandNode(selectedNode.slug)}
                >
                  Expand This Node ↘
                </button>
              )}
              {selectedNode.previewUrl ? (
                <button
                  type="button"
                  className="btn-cv btn-cv--crimson"
                  onClick={() =>
                    playTrack({
                      title: selectedNode.title,
                      subtitle: selectedNode.subtitle ?? selectedNode.kind,
                      previewUrl: selectedNode.previewUrl!,
                      artworkUrl: selectedNode.artworkUrl,
                    })
                  }
                >
                  {isSelectedPlaying ? "❚❚ Pause" : "▶ Play 30s"}
                </button>
              ) : null}
              {selectedNode.source === "CURATED" ? (
                <Link href={`/entity/${selectedNode.slug}`} className="btn-cv btn-cv--ghost">
                  Dossier ↗
                </Link>
              ) : selectedNode.sourceUrl ? (
                <a href={selectedNode.sourceUrl} target="_blank" rel="noreferrer" className="btn-cv btn-cv--ghost">
                  Source ↗
                </a>
              ) : null}
            </div>

            <div style={{ borderTop: "1px solid var(--hairline-dark)", paddingTop: "0.85rem" }}>
              <p className="cv-kicker" style={{ marginBottom: "0.5rem" }}>
                Connected Threads ({connectedEdges.length})
              </p>
              <div style={{ display: "grid", gap: "0", maxHeight: "13rem", overflowY: "auto", paddingRight: "0.25rem" }}>
                {connectedEdges.map((edge) => {
                  const otherId = edge.source === selectedNode.id ? edge.target : edge.source;
                  const other = graph?.nodes.find((n) => n.id === otherId);
                  return (
                    <button
                      type="button"
                      key={edge.id}
                      className={`cosmos-edge-btn ${!edge.isFactual ? "cosmos-edge-btn--inf" : ""}`}
                      onClick={() => setSelectedEdgeId(edge.id)}
                    >
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {other?.title ?? edge.label}
                      </span>
                      <span
                        className="edge-dot"
                        title={edge.isFactual ? "Factual link" : "Inferred echo"}
                        style={{ background: edge.isFactual ? "#38bdf8" : "#f59e0b" }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : null}

        <div style={{ borderTop: "1px solid var(--hairline-dark)", marginTop: "auto", paddingTop: "0.9rem" }}>
          <p className="cv-kicker" style={{ marginBottom: "0.45rem" }}>
            Journey Trail ({trail.length})
          </p>
          <p className="pg-meta" style={{ margin: "0 0 0.65rem" }}>
            {trail.map((s) => s.title).join(" → ")}
          </p>
          <button
            type="button"
            className="btn-cv btn-cv--ghost"
            onClick={() => setTrail(graph ? [graph.root] : [])}
          >
            Reset Trail
          </button>
        </div>
      </aside>
    </div>
  );
}
