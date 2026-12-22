"use client";

import Link from "next/link";
import { useState } from "react";
import { afterhoursModes } from "@/lib/content";

export function Afterhours() {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeMode = afterhoursModes[activeIndex];

  return (
    <section className="afterhours-section" id="afterhours" aria-labelledby="afterhours-heading">
      <div className="afterhours-intro">
        <p className="section-kicker">Afterhours / discover by feeling</p>
        <h2 id="afterhours-heading">FEEL<br /><em>SOMETHING.</em></h2>
        <p>
          Skip the genre dropdown. Choose an atmosphere, then follow it across
          formats, cities, and decades.
        </p>
      </div>

      <div className="afterhours-experience">
        <div className="mood-list" role="tablist" aria-label="Afterhours mood prompts">
          {afterhoursModes.map((mode, index) => (
            <button
              type="button"
              role="tab"
              aria-selected={index === activeIndex}
              className={index === activeIndex ? "is-active" : ""}
              onClick={() => setActiveIndex(index)}
              key={mode.prompt}
            >
              <span>{String(index + 1).padStart(2, "0")}</span>
              {mode.prompt}
            </button>
          ))}
        </div>
        <div className={`mood-result mood-result--${activeMode.tone}`} role="tabpanel">
          <div className="mood-art" aria-hidden="true">
            <span>{activeMode.artLabel}</span>
          </div>
          <div className="mood-copy">
            <p className="section-kicker">{activeMode.eyebrow}</p>
            <h3>{activeMode.title}</h3>
            <p>{activeMode.description}</p>
            <ul>
              {activeMode.selection.map((item) => <li key={item}>{item}</li>)}
            </ul>
            <Link href="/afterhours" className="arrow-link arrow-link--light">
              <span>OPEN THIS WORLD</span>
              <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
