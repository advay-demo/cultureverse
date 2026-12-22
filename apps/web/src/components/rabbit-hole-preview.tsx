"use client";

import Link from "next/link";
import { useState } from "react";
import { rabbitNodes } from "@/lib/content";

export function RabbitHolePreview() {
  const [activeId, setActiveId] = useState("nocturne");
  const activeNode = rabbitNodes.find((node) => node.id === activeId) ?? rabbitNodes[0];

  return (
    <section className="rabbit-section" id="rabbit-hole" aria-labelledby="rabbit-heading">
      <div className="rabbit-heading">
        <p className="section-kicker">The Rabbit Hole / live preview</p>
        <h2 id="rabbit-heading">ONE DISCOVERY.<br />INFINITE DIRECTIONS.</h2>
        <p>
          Move through a living web of credits, atmospheres, influences, and
          unexpected cultural echoes.
        </p>
      </div>

      <div className="rabbit-experience">
        <div className="rabbit-graph" aria-label="Interactive cultural connection preview">
          <svg className="rabbit-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <line x1="50" y1="49" x2="21" y2="25" />
            <line x1="50" y1="49" x2="78" y2="24" />
            <line x1="50" y1="49" x2="82" y2="71" />
            <line x1="50" y1="49" x2="23" y2="76" />
            <line x1="21" y1="25" x2="23" y2="76" />
          </svg>
          {rabbitNodes.map((node) => (
            <button
              type="button"
              key={node.id}
              className={`graph-node graph-node--${node.tone} ${activeId === node.id ? "is-active" : ""}`}
              style={{ left: `${node.x}%`, top: `${node.y}%` }}
              onClick={() => setActiveId(node.id)}
              aria-pressed={activeId === node.id}
            >
              <span>{node.label}</span>
              <small>{node.kind}</small>
            </button>
          ))}
          <span className="graph-coordinate graph-coordinate--top">36°N / 139°E</span>
          <span className="graph-coordinate graph-coordinate--bottom">DEPTH 02 / 08</span>
        </div>
        <aside className="rabbit-panel" aria-live="polite">
          <p className="section-kicker">Selected connection</p>
          <span className={`panel-orb panel-orb--${activeNode.tone}`} aria-hidden="true" />
          <h3>{activeNode.label}</h3>
          <p className="panel-kind">{activeNode.kind} · {activeNode.year}</p>
          <p>{activeNode.description}</p>
          <div className="relationship-label">
            <span>THREAD</span>
            {activeNode.relationship}
          </div>
          <button type="button" onClick={() => setActiveId("nocturne")}>
            RESET PATH <span aria-hidden="true">↺</span>
          </button>
        </aside>
      </div>

      <Link className="arrow-link arrow-link--light rabbit-cta" href="/rabbit-hole?start=in-the-mood-for-love">
        <span>ENTER THE RABBIT HOLE</span>
        <span aria-hidden="true">↘</span>
      </Link>
    </section>
  );
}
