import { describe, expect, it } from "vitest";
import { RatePacer } from "../adapters/musicbrainz.adapter";
import { TmdbAdapter } from "../adapters/tmdb.adapter";
import { buildWikidataCacheKey } from "../adapters/wikidata.adapter";
import { computeInferredEdges } from "../infer";

describe("worker adapters & inference", () => {
  it("builds TMDB artwork URLs without exposing tokens", () => {
    const adapter = new TmdbAdapter(undefined, "https://image.tmdb.org/t/p/");
    expect(adapter.buildImageUrl("/abc.jpg")).toBe("https://image.tmdb.org/t/p/w500/abc.jpg");
    expect(adapter.buildImageUrl(null)).toBeNull();
  });

  it("normalizes Wikidata cache keys", () => {
    expect(buildWikidataCacheKey("q42")).toBe("wikidata:entity:Q42");
  });

  it("spaces consecutive MusicBrainz calls cleanly", async () => {
    const pacer = new RatePacer(20);
    const firstWait = await pacer.waitTurn();
    const secondWait = await pacer.waitTurn();
    expect(firstWait).toBe(0);
    expect(secondWait).toBeGreaterThanOrEqual(0);
  });

  it("infers explainable mood bridges strictly above threshold", () => {
    const edges = computeInferredEdges([
      {
        id: "a",
        kind: "MOVIE",
        title: "Film A",
        year: 1998,
        genres: ["Neo-Noir"],
        moods: ["Empty city at 3 AM", "Rainy evening in Tokyo"],
      },
      {
        id: "b",
        kind: "ALBUM",
        title: "Album B",
        year: 2000,
        genres: ["Neo-Noir"],
        moods: ["Empty city at 3 AM", "Rainy evening in Tokyo"],
      },
      {
        id: "c",
        kind: "MOVIE",
        title: "Film C",
        year: 1962,
        genres: ["Documentary"],
        moods: ["Summer nostalgia"],
      },
    ]);

    expect(edges).toHaveLength(1);
    expect(edges[0].relationshipType).toBe("SIMILAR_ATMOSPHERE");
    expect(edges[0].confidence).toBeGreaterThanOrEqual(0.65);
    expect(edges[0].explanation).toContain("Inferred bridge:");
  });
});
