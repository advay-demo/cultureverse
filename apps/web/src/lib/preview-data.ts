import {
  SEED_CAPSULES,
  SEED_COUNTRIES,
  SEED_CREDITS,
  SEED_ENTITIES,
  SEED_GENRES,
  SEED_MOODS,
  SEED_RELATIONSHIPS,
} from "@cultureverse/db/seed-data";
import type {
  AfterhoursMoodSummary,
  AfterhoursRankedItem,
  AfterhoursResponse,
  ArchiveResponse,
  CapsuleDetail,
  CapsuleSummary,
  EntityDetail,
  EntityKind,
  EntitySummary,
  GraphEdge,
  GraphNode,
  GraphResponse,
  RelatedConnection,
  ScoreComponent,
  SearchResponse,
} from "@cultureverse/types";

const countryByCode = new Map(SEED_COUNTRIES.map((c) => [c.code, c]));
const genreBySlug = new Map(SEED_GENRES.map((g) => [g.slug, g]));
const moodBySlug = new Map(SEED_MOODS.map((m) => [m.slug, m]));

function formatLabel(raw: string): string {
  return raw
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

const summaries: EntitySummary[] = SEED_ENTITIES.map((e) => {
  const country = e.countryCodes?.[0] ? countryByCode.get(e.countryCodes[0]) ?? null : null;
  return {
    id: `seed:${e.slug}`,
    slug: e.slug,
    kind: e.kind,
    title: e.title,
    subtitle: e.subtitle ?? null,
    summary: e.summary,
    year: e.year ?? null,
    decade: e.year ? Math.floor(e.year / 10) * 10 : null,
    countryCode: country?.code ?? null,
    countryName: country?.name ?? null,
    artworkUrl: null,
    accentTone: e.accentTone,
    provenance: e.provenance,
    sourceUrl: null,
    genres: (e.genreSlugs ?? []).map((s) => genreBySlug.get(s)?.name ?? s),
    moods: (e.moodSlugs ?? []).map((s) => moodBySlug.get(s)?.label ?? s),
  };
});

const summaryBySlug = new Map(summaries.map((s) => [s.slug, s]));
const rawBySlug = new Map(SEED_ENTITIES.map((e) => [e.slug, e]));

export function previewSearch(params: {
  q?: string;
  kind?: string;
  decade?: number;
  country?: string;
  mood?: string;
  genre?: string;
  movement?: string;
  cursor?: string;
  limit?: number;
}): SearchResponse {
  const limit = params.limit ?? 18;
  const offset = params.cursor ? Number.parseInt(params.cursor, 10) || 0 : 0;
  const needle = (params.q ?? "").trim().toLowerCase();

  let filtered = summaries.filter((item) => {
    if (params.kind && item.kind !== params.kind) return false;
    if (params.decade && item.decade !== params.decade) return false;
    if (
      params.country &&
      item.countryCode?.toLowerCase() !== params.country.toLowerCase() &&
      !item.countryName?.toLowerCase().includes(params.country.toLowerCase())
    ) {
      return false;
    }
    if (
      params.mood &&
      !(rawBySlug.get(item.slug)?.moodSlugs ?? []).includes(params.mood) &&
      !item.moods.some((m) => m.toLowerCase().includes(params.mood!.toLowerCase()))
    ) {
      return false;
    }
    if (
      params.genre &&
      !(rawBySlug.get(item.slug)?.genreSlugs ?? []).includes(params.genre) &&
      !item.genres.some((g) => g.toLowerCase().includes(params.genre!.toLowerCase()))
    ) {
      return false;
    }
    if (params.movement) {
      const linked = SEED_RELATIONSHIPS.some(
        (r) =>
          r.sourceSlug === item.slug &&
          r.targetSlug === params.movement &&
          r.relationshipType === "PART_OF_MOVEMENT",
      );
      if (!linked) return false;
    }
    if (needle.length > 0) {
      const haystack = [
        item.title,
        item.subtitle ?? "",
        item.summary ?? "",
        item.countryName ?? "",
        ...item.genres,
        ...item.moods,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    }
    return true;
  });

  if (needle.length > 0) {
    filtered = [...filtered].sort((a, b) => {
      const rank = (t: string) => {
        const lower = t.toLowerCase();
        if (lower === needle) return 0;
        if (lower.startsWith(needle)) return 1;
        if (lower.includes(needle)) return 2;
        return 3;
      };
      return rank(a.title) - rank(b.title);
    });
  } else {
    filtered = [...filtered].sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || a.title.localeCompare(b.title));
  }

  const page = filtered.slice(offset, offset + limit);
  const kindCounts = new Map<EntityKind, number>();
  const decadeCounts = new Map<number, number>();
  const countryCounts = new Map<string, { code: string; name: string; count: number }>();

  for (const item of summaries) {
    kindCounts.set(item.kind, (kindCounts.get(item.kind) ?? 0) + 1);
    if (item.decade) decadeCounts.set(item.decade, (decadeCounts.get(item.decade) ?? 0) + 1);
    if (item.countryCode && item.countryName) {
      const cur = countryCounts.get(item.countryCode) ?? {
        code: item.countryCode,
        name: item.countryName,
        count: 0,
      };
      cur.count += 1;
      countryCounts.set(item.countryCode, cur);
    }
  }

  return {
    items: page,
    nextCursor: offset + limit < filtered.length ? String(offset + limit) : null,
    totalEstimate: filtered.length,
    tookMs: 0.4,
    facets: {
      kinds: [...kindCounts.entries()].map(([kind, count]) => ({ kind, count })),
      decades: [...decadeCounts.entries()]
        .sort((a, b) => b[0] - a[0])
        .map(([decade, count]) => ({ decade, count })),
      countries: [...countryCounts.values()].sort((a, b) => b.count - a.count),
    },
  };
}

export function previewEntityDetail(slug: string): EntityDetail | null {
  const summary = summaryBySlug.get(slug);
  const raw = rawBySlug.get(slug);
  if (!summary || !raw) return null;

  const mediaCredits = SEED_CREDITS.filter((c) => c.mediaSlug === slug);
  const personCredits = SEED_CREDITS.filter((c) => c.personSlug === slug);

  const credits = (mediaCredits.length > 0 ? mediaCredits : personCredits).map((c, idx) => {
    const otherSlug = mediaCredits.length > 0 ? c.personSlug : c.mediaSlug;
    const other = summaryBySlug.get(otherSlug);
    return {
      id: `credit:${slug}:${otherSlug}:${idx}`,
      role: c.role,
      billingOrder: c.billingOrder ?? null,
      characterName: null,
      person: {
        id: other?.id ?? `seed:${otherSlug}`,
        slug: otherSlug,
        title: other?.title ?? otherSlug,
        kind: other?.kind ?? "PERSON",
        accentTone: other?.accentTone ?? "paper",
      },
    };
  });

  const connections: RelatedConnection[] = [];
  SEED_RELATIONSHIPS.forEach((rel, idx) => {
    if (rel.sourceSlug === slug) {
      const target = summaryBySlug.get(rel.targetSlug);
      if (target) {
        connections.push({
          relationshipId: `rel:${idx}`,
          direction: "OUTGOING",
          relationshipType: rel.relationshipType,
          isFactual: rel.isFactual,
          confidence: rel.confidence,
          provenance: rel.provenance,
          explanation: rel.explanation,
          entity: target,
        });
      }
    } else if (rel.targetSlug === slug) {
      const source = summaryBySlug.get(rel.sourceSlug);
      if (source) {
        connections.push({
          relationshipId: `rel:${idx}`,
          direction: "INCOMING",
          relationshipType: rel.relationshipType,
          isFactual: rel.isFactual,
          confidence: rel.confidence,
          provenance: rel.provenance,
          explanation: rel.explanation,
          entity: source,
        });
      }
    }
  });

  return {
    ...summary,
    runtimeMinutes: raw.runtimeMinutes ?? null,
    metadata: raw.metadata ?? {},
    credits,
    externalIds: [],
    connections,
    updatedAt: "2026-12-20T00:00:00.000Z",
  };
}

export function previewGraph(params: {
  slug: string;
  depth?: number;
  limit?: number;
  factMode?: "all" | "factual" | "inferred";
  minConfidence?: number;
}): GraphResponse | null {
  const rootSummary = summaryBySlug.get(params.slug);
  if (!rootSummary) return null;

  const maxDepth = Math.min(3, Math.max(1, params.depth ?? 2));
  const limit = Math.min(60, Math.max(4, params.limit ?? 24));
  const factMode = params.factMode ?? "all";
  const minConf = params.minConfidence ?? 0;

  const visitedDepth = new Map<string, number>([[params.slug, 0]]);
  const queue: { slug: string; depth: number }[] = [{ slug: params.slug, depth: 0 }];
  const edgeSet = new Map<string, GraphEdge>();
  let truncated = false;

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.depth >= maxDepth) continue;

    const candidates = SEED_RELATIONSHIPS.map((rel, idx) => ({ rel, idx })).filter(({ rel }) => {
      if (rel.sourceSlug !== current.slug && rel.targetSlug !== current.slug) return false;
      if (factMode === "factual" && !rel.isFactual) return false;
      if (factMode === "inferred" && rel.isFactual) return false;
      if (rel.confidence < minConf) return false;
      return true;
    });

    candidates.sort((a, b) => {
      if (a.rel.isFactual !== b.rel.isFactual) return a.rel.isFactual ? -1 : 1;
      return b.rel.confidence - a.rel.confidence;
    });

    for (const { rel, idx } of candidates) {
      const nextSlug = rel.sourceSlug === current.slug ? rel.targetSlug : rel.sourceSlug;
      if (!visitedDepth.has(nextSlug)) {
        if (visitedDepth.size >= limit) {
          truncated = true;
          continue;
        }
        visitedDepth.set(nextSlug, current.depth + 1);
        queue.push({ slug: nextSlug, depth: current.depth + 1 });
      }
      if (visitedDepth.has(rel.sourceSlug) && visitedDepth.has(rel.targetSlug)) {
        const edgeId = `seed-rel-${idx}`;
        if (!edgeSet.has(edgeId)) {
          edgeSet.set(edgeId, {
            id: edgeId,
            source: `seed:${rel.sourceSlug}`,
            target: `seed:${rel.targetSlug}`,
            relationshipType: rel.relationshipType,
            label: formatLabel(rel.relationshipType),
            isFactual: rel.isFactual,
            confidence: rel.confidence,
            provenance: rel.provenance,
            explanation: rel.explanation,
          });
        }
      }
    }
  }

  const toNode = (slug: string): GraphNode => {
    const s = summaryBySlug.get(slug)!;
    return {
      id: s.id,
      slug: s.slug,
      kind: s.kind,
      title: s.title,
      subtitle: s.subtitle,
      summary: s.summary,
      year: s.year,
      artworkUrl: null,
      accentTone: s.accentTone,
      depth: visitedDepth.get(slug) ?? 0,
      isRoot: slug === params.slug,
      provenance: s.provenance,
    };
  };

  return {
    root: toNode(params.slug),
    nodes: [...visitedDepth.keys()].map(toNode),
    edges: [...edgeSet.values()],
    depth: maxDepth,
    truncated,
    cached: false,
    tookMs: 0.6,
  };
}

export function previewMoods(): AfterhoursMoodSummary[] {
  return SEED_MOODS.map((m) => ({
    slug: m.slug,
    label: m.label,
    prompt: m.prompt,
    eyebrow: m.eyebrow,
    description: m.description,
    accentTone: m.accentTone,
    artLabel: m.artLabel,
    entityCount: SEED_ENTITIES.filter((e) => e.moodSlugs?.includes(m.slug)).length,
  }));
}

export function previewAfterhours(moodSlug: string): AfterhoursResponse {
  const mood = previewMoods().find((m) => m.slug === moodSlug) ?? previewMoods()[0];
  const matched = SEED_ENTITIES.filter((e) => e.moodSlugs?.includes(mood.slug));

  const items: AfterhoursRankedItem[] = matched
    .map((raw) => {
      const entity = summaryBySlug.get(raw.slug)!;
      const idx = raw.moodSlugs!.indexOf(mood.slug);
      const moodPoints = Math.round(Math.max(0.5, 1 - idx * 0.15) * 40);
      const connectionCount = SEED_RELATIONSHIPS.filter(
        (r) => r.sourceSlug === raw.slug || r.targetSlug === raw.slug,
      ).length;
      const genrePoints = Math.min(15, entity.genres.length * 6);
      const eraPoints = entity.decade ? 9 : 0;
      const countryPoints = entity.countryCode ? 7 : 0;
      const graphPoints = Math.min(13, Math.round(connectionCount * 2.6));
      const breakdown: ScoreComponent[] = [
        { factor: "mood", label: "Mood alignment", points: moodPoints, maxPoints: 40, detail: moodPoints >= 35 ? "Core editorial match." : "Secondary mood tag." },
        { factor: "genre", label: "Genre weave", points: genrePoints, maxPoints: 15, detail: entity.genres.join(", ") || "Cross-genre contrast." },
        { factor: "era", label: "Era context", points: eraPoints, maxPoints: 12, detail: entity.decade ? `${entity.decade}s work.` : "Undated creator." },
        { factor: "country", label: "Place resonance", points: countryPoints, maxPoints: 10, detail: entity.countryName ?? "Global." },
        { factor: "graph", label: "Graph proximity", points: graphPoints, maxPoints: 13, detail: `${connectionCount} linked nodes.` },
        { factor: "preference", label: "Your library signal", points: 0, maxPoints: 10, detail: "Sign in against the live API to apply your library." },
      ];
      const reasons = [
        moodPoints >= 35 ? "Core pick for this mood" : "Shares this mood register",
        connectionCount >= 3 ? `Connected to ${connectionCount} nodes` : entity.genres[0] ? `Genre: ${entity.genres[0]}` : "Curated entry",
      ];
      return {
        entity,
        score: breakdown.reduce((sum, part) => sum + part.points, 0),
        breakdown,
        reasons,
      };
    })
    .sort((a, b) => b.score - a.score);

  return { mood, items, personalized: false, tookMs: 0.5 };
}

export function previewArchive(): ArchiveResponse {
  const facet = previewSearch({}).facets;
  return {
    countries: facet.countries.map((c) => ({ key: c.code, label: c.name, count: c.count })),
    decades: [...facet.decades]
      .sort((a, b) => a.decade - b.decade)
      .map((d) => ({ key: String(d.decade), label: `${d.decade}s`, count: d.count })),
    genres: SEED_GENRES.map((g) => ({
      key: g.slug,
      label: g.name,
      subtitle: g.description,
      count: SEED_ENTITIES.filter((e) => e.genreSlugs?.includes(g.slug)).length,
    })).filter((g) => g.count > 0),
    movements: SEED_ENTITIES.filter((e) => e.kind === "MOVEMENT").map((m) => ({
      key: m.slug,
      label: m.title,
      subtitle: m.subtitle,
      count: SEED_RELATIONSHIPS.filter((r) => r.targetSlug === m.slug).length,
    })),
    creators: SEED_ENTITIES.filter((e) => e.kind === "PERSON" || e.kind === "ORGANIZATION")
      .slice(0, 12)
      .map((c) => ({
        key: c.slug,
        label: c.title,
        subtitle: c.subtitle,
        count: SEED_CREDITS.filter((cr) => cr.personSlug === c.slug).length,
      })),
    timeline: summaries
      .filter((s) => s.year && ["MOVIE", "TV_SHOW", "ALBUM"].includes(s.kind))
      .sort((a, b) => (a.year ?? 0) - (b.year ?? 0))
      .map((s) => ({
        year: s.year!,
        slug: s.slug,
        title: s.title,
        kind: s.kind,
        countryName: s.countryName,
        accentTone: s.accentTone,
      })),
  };
}

export function previewCapsules(): CapsuleSummary[] {
  return SEED_CAPSULES.map((c) => ({
    id: `seed-cap:${c.slug}`,
    slug: c.slug,
    title: c.title,
    description: c.description,
    coverText: c.coverText,
    accentTone: c.accentTone,
    isPublic: true,
    curatorName: "Cultureverse Editorial",
    curatorId: "editorial",
    itemCount: c.items.length,
    updatedAt: "2026-12-20T00:00:00.000Z",
  }));
}

export function previewCapsuleDetail(slug: string): CapsuleDetail | null {
  const cap = SEED_CAPSULES.find((c) => c.slug === slug);
  if (!cap) return null;
  const summary = previewCapsules().find((c) => c.slug === slug)!;
  return {
    ...summary,
    items: cap.items
      .map((item, idx) => {
        const entity = summaryBySlug.get(item.slug);
        if (!entity) return null;
        return {
          id: `seed-cap-item:${slug}:${idx}`,
          position: idx + 1,
          note: item.note,
          entity,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x)),
  };
}
