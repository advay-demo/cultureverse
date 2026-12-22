"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useMemo, useState } from "react";
import { discoverySuggestions } from "@/lib/content";

const filters = ["Everything", "Films", "Sound", "Series", "Albums"] as const;
const filterTypes = {
  Films: "Film",
  Sound: "Album",
  Series: "Series",
  Albums: "Album",
} as const;

export function DiscoveryConsole() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<(typeof filters)[number]>("Everything");
  const [isFocused, setIsFocused] = useState(false);
  const [status, setStatus] = useState("Explore a title, person, mood, or connection.");

  const suggestions = useMemo(() => {
    const matchingType = activeFilter === "Everything"
      ? discoverySuggestions
      : discoverySuggestions.filter((item) => item.type === filterTypes[activeFilter]);
    const normalizedQuery = query.trim().toLowerCase();

    return normalizedQuery
      ? matchingType.filter((item) =>
          [item.title, item.meta, item.type].join(" ").toLowerCase().includes(normalizedQuery),
        )
      : matchingType;
  }, [activeFilter, query]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    const qs = new URLSearchParams();
    if (trimmed) qs.set("q", trimmed);
    if (activeFilter === "Films") qs.set("kind", "MOVIE");
    if (activeFilter === "Series") qs.set("kind", "TV_SHOW");
    if (activeFilter === "Albums" || activeFilter === "Sound") qs.set("kind", "ALBUM");
    router.push(`/explore${qs.toString() ? `?${qs.toString()}` : ""}`);
  }

  function chooseSuggestion(title: string) {
    setQuery(title);
    setStatus(`Opening Explore for “${title}”…`);
    router.push(`/explore?q=${encodeURIComponent(title)}`);
  }

  return (
    <section className="discovery-console" id="explore" aria-labelledby="discovery-heading">
      <div className="discovery-heading">
        <p className="section-kicker">Universal discovery / beta</p>
        <h2 id="discovery-heading">WHAT ARE YOU<br />LOOKING FOR?</h2>
      </div>
      <div className="console-panel">
        <form className="search-form" onSubmit={submitSearch}>
          <label className="sr-only" htmlFor="culture-search">
            Search Cultureverse
          </label>
          <svg viewBox="0 0 24 24" aria-hidden="true" className="search-icon">
            <circle cx="10.8" cy="10.8" r="6.2" />
            <path d="m16 16 4.4 4.4" />
          </svg>
          <input
            id="culture-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onFocus={() => setIsFocused(true)}
            placeholder="Search titles, creators, moods, connections…"
            autoComplete="off"
          />
          <button type="submit">SEARCH <span aria-hidden="true">↗</span></button>
        </form>

        <div className="filter-row" aria-label="Filter discovery suggestions">
          {filters.map((filter) => (
            <button
              type="button"
              className={filter === activeFilter ? "is-active" : ""}
              aria-pressed={filter === activeFilter}
              key={filter}
              onClick={() => {
                setActiveFilter(filter);
                setStatus(`Showing ${filter.toLowerCase()} connections.`);
              }}
            >
              {filter === "Everything" ? "EVERYTHING" : filter.toUpperCase()}
            </button>
          ))}
        </div>

        {(isFocused || query) && (
          <div className="search-suggestions" aria-label="Suggested discoveries">
            {suggestions.length > 0 ? (
              suggestions.slice(0, 4).map((suggestion) => (
                <button type="button" key={suggestion.title} onClick={() => chooseSuggestion(suggestion.title)}>
                  <span className={`suggestion-mark suggestion-mark--${suggestion.tone}`} aria-hidden="true" />
                  <span>
                    <strong>{suggestion.title}</strong>
                    <small>{suggestion.meta}</small>
                  </span>
                  <em>{suggestion.type}</em>
                  <b aria-hidden="true">↗</b>
                </button>
              ))
            ) : (
              <p className="no-results">No local suggestion yet — the live catalog comes next.</p>
            )}
          </div>
        )}
        <p className="console-status" role="status">{status}</p>
      </div>
    </section>
  );
}
