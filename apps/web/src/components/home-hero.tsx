"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

export interface CalmHeroSlide {
  label: string;
  sub: string;
  artworkUrl: string;
  slug: string;
}

export function HomeHero({ slides }: { slides: CalmHeroSlide[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [idx, setIdx] = useState(0);
  const current = slides[idx] ?? slides[0];

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = query.trim();
    router.push(trimmed ? `/explore?q=${encodeURIComponent(trimmed)}` : "/explore");
  }

  return (
    <section className="calm-hero" aria-label="Cultureverse introduction">
      <div className="calm-backdrop" aria-hidden="true">
        {slides.map((s, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={s.slug}
            src={s.artworkUrl}
            alt=""
            referrerPolicy="no-referrer"
            className={i === idx ? "is-active" : undefined}
          />
        ))}
      </div>
      <div className="calm-vignette" aria-hidden="true" />
      <div className="film-grain" aria-hidden="true" />

      <div className="calm-hero-inner">
        <p className="cv-kicker cv-kicker--red">CULTUREVERSE</p>
        <h1>
          Start with one work.
          <br />
          See <em>everything</em> it connects to.
        </h1>
        <p className="calm-sub">
          Search any movie, TV show, album, song, artist, or book — then trace the creators,
          soundtracks, moods, and hidden threads linking them.
        </p>

        <form className="calm-search" onSubmit={onSubmit}>
          <label htmlFor="hero-search" className="sr-only">
            Search any movie, TV show, album, song, artist, or book
          </label>
          <input
            id="hero-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search any movie, show, song, album, artist, or book…"
            autoComplete="off"
          />
          <button type="submit" className="btn-cv btn-cv--crimson">
            Search ↗
          </button>
        </form>

        <div className="calm-starters">
          <span>Try:</span>
          <Link href="/rabbit-hole?start=in-the-mood-for-love">In the Mood for Love →</Link>
          <Link href="/rabbit-hole?q=Interstellar">Interstellar →</Link>
          <Link href="/afterhours">Or describe a vibe →</Link>
        </div>
      </div>

      {slides.length > 1 ? (
        <div className="calm-caption">
          <span>
            {current?.label} — {current?.sub}
          </span>
          <div className="calm-dots" role="tablist" aria-label="Change backdrop image">
            {slides.map((s, i) => (
              <button
                key={s.slug}
                type="button"
                role="tab"
                aria-selected={i === idx}
                aria-label={`Show ${s.label}`}
                className={i === idx ? "is-active" : undefined}
                onClick={() => setIdx(i)}
              />
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
