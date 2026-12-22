"use client";

import Link from "next/link";
import { useState } from "react";
import type { GraphResponse } from "@cultureverse/types";
import { CosmicConstellation } from "./cosmic-constellation";

export function CosmicPreview({ graph }: { graph: GraphResponse }) {
  const [selectedId, setSelectedId] = useState<string | null>(graph.root.id);

  return (
    <section className="constellation-band" aria-labelledby="constellation-heading">
      <div className="constellation-overlay-copy">
        <p className="cv-kicker" style={{ color: "var(--cyan)" }}>
          [ THE RABBIT HOLE / COSMIC GRAPH ]
        </p>
        <h2 id="constellation-heading">
          EVERYTHING
          <br />
          CONNECTS.
        </h2>
        <p>
          Films, composers, albums, movements, and moods mapped as a glowing constellation.
          Drag, zoom, and follow factual credits or inferred echoes.
        </p>
        <Link href="/rabbit-hole?start=in-the-mood-for-love" className="btn-cv btn-cv--crimson">
          Enter Full Constellation ↘
        </Link>
      </div>

      <div style={{ width: "100%", height: "540px" }}>
        <CosmicConstellation
          nodes={graph.nodes}
          edges={graph.edges}
          selectedNodeId={selectedId}
          selectedEdgeId={null}
          onSelectNode={setSelectedId}
          height="540px"
        />
      </div>
    </section>
  );
}
