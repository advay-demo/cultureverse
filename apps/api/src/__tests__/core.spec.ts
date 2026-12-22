import { describe, expect, it } from "vitest";
import { graphQuerySchema, searchQuerySchema } from "@cultureverse/validation";
import { hashPassword, verifyPassword } from "../common/crypto";
import { scoreAfterhoursCandidate } from "../modules/afterhours.service";
import { assembleGraphResponse, type RawTraversalNode } from "../modules/graph.service";
import { computeCulturalDna } from "../modules/universe.service";

describe("crypto helpers", () => {
  it("hashes passwords with unique salts and verifies accurately", () => {
    const a = hashPassword("correct-horse-battery");
    const b = hashPassword("correct-horse-battery");
    expect(a).not.toEqual(b);
    expect(verifyPassword("correct-horse-battery", a)).toBe(true);
    expect(verifyPassword("wrong-password", a)).toBe(false);
    expect(verifyPassword("anything", "disabled:deadbeef")).toBe(false);
  });
});

describe("graph assembly", () => {
  it("deduplicates edges, orders factual edges first, and respects node limit", () => {
    const mkNode = (id: string, title: string): RawTraversalNode => ({
      id,
      slug: id,
      kind: "MOVIE",
      title,
      subtitle: null,
      summary: null,
      year: 2000,
      artwork_url: null,
      accent_tone: "acid",
      provenance: "SEED",
    });

    const nodesById = new Map<string, RawTraversalNode>([
      ["root", mkNode("root", "Root")],
      ["fact", mkNode("fact", "Fact Node")],
      ["inf", mkNode("inf", "Inferred Node")],
      ["extra", mkNode("extra", "Extra Node")],
    ]);

    const result = assembleGraphResponse({
      root: mkNode("root", "Root"),
      nodesById,
      depth: 2,
      limit: 2,
      cached: false,
      tookMs: 3.1,
      traversalEdges: [
        {
          edge_id: "e-inf",
          source_entity_id: "root",
          target_entity_id: "inf",
          relationship_type: "SIMILAR_ATMOSPHERE",
          is_factual: false,
          confidence: 0.99,
          provenance: "INFERRED_RULE",
          explanation: "Inferred edge",
          depth: 1,
        },
        {
          edge_id: "e-fact",
          source_entity_id: "root",
          target_entity_id: "fact",
          relationship_type: "DIRECTED_BY",
          is_factual: true,
          confidence: 0.9,
          provenance: "SEED",
          explanation: "Factual edge",
          depth: 1,
        },
        {
          edge_id: "e-fact",
          source_entity_id: "root",
          target_entity_id: "fact",
          relationship_type: "DIRECTED_BY",
          is_factual: true,
          confidence: 0.9,
          provenance: "SEED",
          explanation: "Duplicate factual edge",
          depth: 2,
        },
      ],
    });

    expect(result.truncated).toBe(true);
    expect(result.nodes.map((n) => n.id)).toEqual(["root", "fact"]);
    expect(result.edges).toHaveLength(1);
    expect(result.edges[0].isFactual).toBe(true);
  });
});

describe("afterhours explainable scoring", () => {
  it("exposes every point in breakdown and honors explicit user preference only", () => {
    const item = scoreAfterhoursCandidate({
      entity: {
        id: "1",
        slug: "in-the-mood-for-love",
        kind: "MOVIE",
        title: "In the Mood for Love",
        subtitle: "Wong Kar-wai · 2000",
        summary: null,
        year: 2000,
        decade: 2000,
        countryCode: "HK",
        countryName: "Hong Kong",
        artworkUrl: null,
        accentTone: "orange",
        provenance: "SEED",
        sourceUrl: null,
        genres: ["Drama", "Neo-Noir"],
        moods: ["Rainy evening in Tokyo"],
      },
      moodWeight: 1.0,
      connectionCount: 5,
      cohortGenres: new Set(["Drama", "Neo-Noir"]),
      cohortCountries: new Set(["HK"]),
      requestedDecade: 2000,
      requestedCountry: "HK",
      userPreferredGenres: new Set(["Neo-Noir"]),
      userPreferredCountries: new Set(["HK"]),
      userPreferredMoods: new Set(["Rainy evening in Tokyo"]),
    });

    const sum = item.breakdown.reduce((acc, part) => acc + part.points, 0);
    expect(item.score).toBe(sum);
    expect(item.score).toBe(100);
    expect(item.reasons.length).toBeGreaterThan(0);
    expect(item.reasons.length).toBeLessThanOrEqual(3);
  });
});

describe("cultural DNA", () => {
  it("stays blank on view-only activity and separates saved vs consumed", () => {
    const emptyDna = computeCulturalDna({
      library: [],
      activity: [{ activityType: "VIEW", createdAt: new Date("2026-12-01") }],
      trailCount: 0,
      capsuleCount: 0,
    });
    expect(emptyDna.totals.explicitActions).toBe(0);
    expect(emptyDna.summaryNote).toContain("starts blank");

    const populated = computeCulturalDna({
      library: [
        {
          status: "CONSUMED",
          createdAt: new Date("2026-11-10"),
          entity: {
            kind: "MOVIE",
            decade: 2000,
            countryName: "Hong Kong",
            moods: ["Rainy evening in Tokyo"],
          },
          creators: ["Wong Kar-wai"],
        },
        {
          status: "SAVED",
          createdAt: new Date("2026-12-10"),
          entity: {
            kind: "ALBUM",
            decade: 1990,
            countryName: "France",
            moods: ["Summer nostalgia"],
          },
          creators: ["Air"],
        },
      ],
      activity: [{ activityType: "GRAPH_EXPAND", createdAt: new Date("2026-12-11") }],
      trailCount: 1,
      capsuleCount: 0,
    });

    expect(populated.totals.saved).toBe(1);
    expect(populated.totals.consumed).toBe(1);
    expect(populated.totals.explicitActions).toBe(3);
    expect(populated.summaryNote).toContain("never treated as favorites");
    expect(populated.mediaBalance).toHaveLength(2);
    expect(populated.timeline).toHaveLength(2);
  });
});

describe("shared Zod query validation", () => {
  it("parses valid graph filters and rejects depth > 3", () => {
    const parsed = graphQuerySchema.parse({
      depth: "2",
      types: "directed_by,similar_atmosphere,INVALID_TYPE",
      factMode: "factual",
    });
    expect(parsed.depth).toBe(2);
    expect(parsed.types).toEqual(["DIRECTED_BY", "SIMILAR_ATMOSPHERE"]);
    expect(() => graphQuerySchema.parse({ depth: "5" })).toThrow();
    expect(searchQuerySchema.parse({ q: "blade", limit: "10" }).limit).toBe(10);
  });
});
