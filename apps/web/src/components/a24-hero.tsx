"use client";

import Link from "next/link";
import { Fragment, useState } from "react";

export interface HeroSlide {
  slug: string;
  title: string;
  year: number | null;
  kindLabel: string;
  summary: string;
  artworkUrl: string | null;
}

export function A24Hero({ slides }: { slides: HeroSlide[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const active = slides[activeIndex] ?? slides[0];

  return (
    <section className="a24-hero" aria-label="Featured works">
      <div className="a24-backdrop" aria-hidden="true">
        {slides.map((slide, idx) =>
          slide.artworkUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={slide.slug}
              src={slide.artworkUrl}
              alt=""
              referrerPolicy="no-referrer"
              className={idx === activeIndex ? "is-active" : undefined}
            />
          ) : null,
        )}
      </div>
      <div className="a24-vignette" aria-hidden="true" />
      <div className="film-grain" aria-hidden="true" />

      <div className="a24-hero-grid">
        <div>
          <p className="cv-kicker cv-kicker--red">[ LIVING CINEMA · SOUND · ARCHIVE ]</p>
          <div className="a24-title-list" role="tablist" aria-label="Featured titles">
            {slides.map((slide, idx) => (
              <Fragment key={slide.slug}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={idx === activeIndex}
                  className={`a24-title-btn ${idx === activeIndex ? "is-active" : ""}`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onFocus={() => setActiveIndex(idx)}
                  onClick={() => setActiveIndex(idx)}
                >
                  <span>{slide.title}</span>
                  {slide.year ? <sup>{slide.year}</sup> : null}
                </button>
                {idx < slides.length - 1 ? (
                  <span className="a24-slash" aria-hidden="true">
                    /
                  </span>
                ) : null}
              </Fragment>
            ))}
          </div>
        </div>

        {active ? (
          <div className="a24-side-meta">
            <p className="cv-kicker">
              {active.kindLabel} {active.year ? `· ${active.year}` : ""}
            </p>
            <p>{active.summary}</p>
            <div className="a24-actions">
              <Link href={`/entity/${active.slug}`} className="cv-link">
                Open Dossier ↗
              </Link>
              <Link
                href={`/rabbit-hole?start=${encodeURIComponent(active.slug)}`}
                className="cv-link"
              >
                Cosmic Graph ↘
              </Link>
            </div>
          </div>
        ) : null}
      </div>

      <span className="a24-scroll-cue" aria-hidden="true">
        Scroll ↓
      </span>
    </section>
  );
}
