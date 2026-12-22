import { type NextRequest, NextResponse } from "next/server";
import { SEED_ENTITIES } from "@cultureverse/db/seed-data";
import type { EntityKind, GraphEdge, GraphNode, RelationshipType } from "@cultureverse/types";
import {
  getHydratedSeedArtwork,
  type LiveCatalogItem,
  searchDeezerArtists,
  searchItunesMusic,
  searchOpenLibraryBooks,
  searchTvMaze,
  searchWikipediaFilms,
} from "@/lib/live-catalog";
import { previewGraph } from "@/lib/preview-data";

export interface ExtendedGraphNode extends GraphNode {
  previewUrl?: string | null;
  source?: string;
  isLowResPoster?: boolean;
  sourceUrl?: string | null;
}

const WIKI_USER_AGENT = "Cultureverse/0.3.0 (https://cultureverse.local; demo@cultureverse.local)";

function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

/** Pulls real Wikipedia article internal links for a movie/director/band/work so graph edges are genuine factual connections */
async function fetchWikipediaRelatedNodes(title: string): Promise<{
  rootSummary: string | null;
  rootYear: number | null;
  rootArt: string | null;
  rootUrl: string | null;
  related: { title: string; subtitle: string; summary: string; artworkUrl: string | null; isLowRes: boolean; url: string }[];
}> {
  try {
    // 1. Find exact Wikipedia page + extract + image
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      title,
    )}&gsrlimit=1&prop=pageimages|extracts|description|links&pllimit=40&plnamespace=0&pilicense=any&piprop=thumbnail|original&pithumbsize=900&exintro=1&explaintext=1&exsentences=2&format=json`;
    const res = await fetch(searchUrl, {
      headers: { "User-Agent": WIKI_USER_AGENT },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return { rootSummary: null, rootYear: null, rootArt: null, rootUrl: null, related: [] };
    const json = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            title: string;
            description?: string;
            extract?: string;
            thumbnail?: { source?: string; width?: number };
            original?: { source?: string; width?: number };
            links?: { title: string }[];
          }
        >;
      };
    };

    const rootPage = Object.values(json.query?.pages ?? {})[0];
    if (!rootPage) return { rootSummary: null, rootYear: null, rootArt: null, rootUrl: null, related: [] };

    const yearMatch = `${rootPage.description ?? ""} ${rootPage.extract ?? ""}`.match(/\b(19\d\d|20[0-2]\d)\b/);
    const rootYear = yearMatch ? Number.parseInt(yearMatch[1], 10) : null;
    const rw = rootPage.original?.width ?? rootPage.thumbnail?.width ?? null;
    const rootArt =
      rw && rw > 1400
        ? rootPage.thumbnail?.source ?? rootPage.original?.source ?? null
        : rootPage.original?.source ?? rootPage.thumbnail?.source ?? null;

    // 2. Filter out dates, awards, seasons, numbers, and generic network links — keep real cultural entities!
    const SKIP = /^(List of|Category:|Wikipedia:|Template:|Help:|Portal:|Academy Award|Golden Globe|BAFTA|British Film|Emmy|Grammy|Oscar|\d+(st|nd|rd|th)\s|season\s+\d|series\s+\d|episode|\d{4}$|Box office|IMDb|Rotten Tomatoes|Metacritic|CinemaScore|DVD|Blu-ray|HBO|Netflix|Hulu|Disney|Amazon|BBC|CBS|NBC|Fox|Showtime|FX|AMC)/i;
    const candidateTitles = (rootPage.links ?? [])
      .map((l) => l.title)
      .filter(
        (t) =>
          t.length >= 3 &&
          t.length <= 48 &&
          !SKIP.test(t) &&
          !/season \d|award|emmy|grammy|oscar|episode|\(TV series\)$/i.test(t) &&
          !t.includes("(identifier)"),
      )
      .slice(0, 26);

    if (candidateTitles.length === 0) {
      return {
        rootSummary: rootPage.extract ?? null,
        rootYear,
        rootArt,
        rootUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(rootPage.title.replace(/ /g, "_"))}`,
        related: [],
      };
    }

    const batchUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
      candidateTitles.join("|"),
    )}&prop=pageimages|description|extracts&pilicense=any&piprop=thumbnail&pithumbsize=500&exintro=1&explaintext=1&exsentences=1&redirects=1&format=json`;
    const batchRes = await fetch(batchUrl, {
      headers: { "User-Agent": WIKI_USER_AGENT },
      next: { revalidate: 3600 },
    });
    const batchJson = batchRes.ok
      ? ((await batchRes.json()) as {
          query?: {
            pages?: Record<
              string,
              {
                title: string;
                missing?: string;
                description?: string;
                extract?: string;
                thumbnail?: { source?: string; width?: number };
              }
            >;
          };
        })
      : { query: { pages: {} } };

    // Prioritize links that look like real people, films, albums, composers, shows, movements, or books
    const CULTURAL = /film|movie|director|composer|actor|actress|singer|musician|band|album|song|soundtrack|television|series|novel|author|writer|cinematograph|producer|movement|genre/i;
    const related = Object.values(batchJson.query?.pages ?? {})
      .filter((p) => !p.missing && p.title && p.title.toLowerCase() !== rootPage.title.toLowerCase())
      .filter((p) => CULTURAL.test(p.description ?? "") || CULTURAL.test(p.extract ?? ""))
      .slice(0, 6)
      .map((p) => ({
        title: p.title,
        subtitle: p.description ?? "Wikipedia reference",
        summary: (p.extract ?? "").slice(0, 200),
        artworkUrl: p.thumbnail?.source ?? null,
        isLowRes: (p.thumbnail?.width ?? 600) < 420,
        url: `https://en.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, "_"))}`,
      }));

    return {
      rootSummary: rootPage.extract ?? null,
      rootYear,
      rootArt,
      rootUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(rootPage.title.replace(/ /g, "_"))}`,
      related,
    };
  } catch {
    return { rootSummary: null, rootYear: null, rootArt: null, rootUrl: null, related: [] };
  }
}

async function fetchTvMazeCast(term: string): Promise<{ name: string; character: string; portrait: string | null; url: string }[]> {
  try {
    const searchRes = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(term)}`, {
      next: { revalidate: 3600 },
    });
    if (!searchRes.ok) return [];
    const results = (await searchRes.json()) as { show: { id: number; name: string } }[];
    const top = results[0]?.show;
    if (!top) return [];

    const castRes = await fetch(`https://api.tvmaze.com/shows/${top.id}/cast`, {
      next: { revalidate: 3600 },
    });
    if (!castRes.ok) return [];
    const cast = (await castRes.json()) as {
      person: { name: string; url?: string; image?: { original?: string; medium?: string } | null };
      character?: { name?: string };
    }[];

    return cast.slice(0, 6).map((c) => ({
      name: c.person.name,
      character: c.character?.name ?? "Cast",
      portrait: c.person.image?.original ?? c.person.image?.medium ?? null,
      url: c.person.url ?? "",
    }));
  } catch {
    return [];
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawQ = (searchParams.get("q") ?? "").trim().slice(0, 120);
  const startSlug = (searchParams.get("start") ?? "").trim();
  const depth = Math.min(3, Math.max(1, Number(searchParams.get("depth") ?? 2) || 2));
  const factMode = (searchParams.get("factMode") ?? "all") as "all" | "factual" | "inferred";

  const t0 = performance.now();

  // 1. Check if this matches one of our curated rich graph seeds!
  const matchedCurated =
    (startSlug && SEED_ENTITIES.find((e) => e.slug === startSlug)) ||
    (rawQ &&
      SEED_ENTITIES.find(
        (e) =>
          e.title.toLowerCase() === rawQ.toLowerCase() ||
          e.slug === slugify(rawQ),
      ));

  if (matchedCurated) {
    const [baseGraph, artMap, extraSongs] = await Promise.all([
      Promise.resolve(previewGraph({ slug: matchedCurated.slug, depth, limit: 30, factMode })),
      getHydratedSeedArtwork(),
      searchItunesMusic(matchedCurated.title, "song", 4),
    ]);

    if (baseGraph) {
      const nodes: ExtendedGraphNode[] = baseGraph.nodes.map((n) => ({
        ...n,
        artworkUrl: artMap[n.slug]?.artworkUrl ?? null,
        previewUrl: artMap[n.slug]?.previewUrl ?? null,
        isLowResPoster: artMap[n.slug]?.isLowResPoster ?? false,
        source: "CURATED",
      }));
      const edges: GraphEdge[] = [...baseGraph.edges];

      // Also weave in live playable soundtrack songs when viewing all or factual links!
      if (factMode !== "inferred") {
        extraSongs.slice(0, 3).forEach((song, i) => {
          if (nodes.some((n) => n.title.toLowerCase() === song.title.toLowerCase())) return;
          const nid = `live-song-${song.id}-${i}`;
          nodes.push({
            id: nid,
            slug: song.slug,
            kind: "TRACK",
            title: song.title,
            subtitle: song.subtitle,
            summary: song.summary,
            year: song.year,
            artworkUrl: song.artworkUrl,
            previewUrl: song.previewUrl,
            isLowResPoster: false,
            depth: 1,
            isRoot: false,
            accentTone: "blue",
            provenance: "MUSICBRAINZ",
            source: song.source,
            sourceUrl: song.sourceUrl,
          });
          edges.push({
            id: `edge-${nid}`,
            source: baseGraph.root.id,
            target: nid,
            relationshipType: "FEATURES_TRACK" as RelationshipType,
            label: "Soundtrack / Match",
            isFactual: true,
            confidence: 0.78,
            provenance: "SEED",
            explanation: `Live audio match found on iTunes for "${matchedCurated.title}".`,
          });
        });
      }

      const rootNode = nodes.find((n) => n.id === baseGraph.root.id) ?? nodes[0];
      return NextResponse.json({
        root: rootNode,
        nodes,
        edges,
        depth,
        truncated: baseGraph.truncated,
        cached: false,
        mode: "curated-plus-live",
        tookMs: Number((performance.now() - t0).toFixed(1)),
      });
    }
  }

  // 2. LIVE UNIVERSAL CONSTELLATION for ANY movie, TV show, album, song, artist, or book!
  const term = rawQ || startSlug.replace(/-/g, " ") || "Interstellar";

  const [wiki, films, shows, albums, songs, artists, books, tvCast] = await Promise.all([
    fetchWikipediaRelatedNodes(term),
    searchWikipediaFilms(term, 4),
    searchTvMaze(term, 3),
    searchItunesMusic(term, "album", 4),
    searchItunesMusic(term, "song", 5),
    searchDeezerArtists(term, 3),
    searchOpenLibraryBooks(term, 3),
    fetchTvMazeCast(term),
  ]);

  // Choose best root item matching the exact term across all sources
  const candidates: LiveCatalogItem[] = [...films, ...shows, ...albums, ...songs, ...artists, ...books];
  const exactRoot =
    candidates.find((c) => c.title.toLowerCase() === term.toLowerCase()) ??
    candidates[0] ??
    null;

  const rootId = `live-root:${slugify(term)}`;
  const rootNode: ExtendedGraphNode = {
    id: rootId,
    slug: slugify(term),
    kind: (exactRoot?.kind === "BOOK" ? "MOVEMENT" : exactRoot?.kind ?? "MOVIE") as EntityKind,
    title: exactRoot?.title ?? term,
    subtitle: exactRoot?.subtitle ?? "Live Cultural Node",
    summary: wiki.rootSummary ?? exactRoot?.summary ?? `Live constellation generated for "${term}".`,
    year: wiki.rootYear ?? exactRoot?.year ?? null,
    artworkUrl: exactRoot?.artworkUrl ?? wiki.rootArt ?? null,
    previewUrl: exactRoot?.previewUrl ?? null,
    isLowResPoster: exactRoot?.isLowResPoster ?? false,
    depth: 0,
    isRoot: true,
    accentTone: "paper",
    provenance: "WIKIDATA",
    source: exactRoot?.source ?? "WIKIPEDIA",
    sourceUrl: exactRoot?.sourceUrl ?? wiki.rootUrl ?? null,
  };

  const nodes: ExtendedGraphNode[] = [rootNode];
  const edges: GraphEdge[] = [];
  const seenTitles = new Set<string>([rootNode.title.toLowerCase()]);

  function addNode(
    item: {
      id: string;
      title: string;
      kind: EntityKind;
      subtitle: string | null;
      summary: string | null;
      year: number | null;
      artworkUrl: string | null;
      previewUrl?: string | null;
      isLowResPoster?: boolean;
      source: string;
      sourceUrl?: string | null;
      depth: number;
    },
    edge: {
      relationshipType: RelationshipType;
      label: string;
      isFactual: boolean;
      confidence: number;
      explanation: string;
      fromId?: string;
    },
  ) {
    const key = item.title.toLowerCase();
    if (seenTitles.has(key)) return;
    if (factMode === "factual" && !edge.isFactual) return;
    if (factMode === "inferred" && edge.isFactual) return;
    seenTitles.add(key);

    nodes.push({
      id: item.id,
      slug: slugify(item.title),
      kind: item.kind,
      title: item.title,
      subtitle: item.subtitle,
      summary: item.summary,
      year: item.year,
      artworkUrl: item.artworkUrl,
      previewUrl: item.previewUrl ?? null,
      isLowResPoster: item.isLowResPoster ?? false,
      depth: item.depth,
      isRoot: false,
      accentTone: edge.isFactual ? "blue" : "orange",
      provenance: edge.isFactual ? "WIKIDATA" : "INFERRED_RULE",
      source: item.source,
      sourceUrl: item.sourceUrl ?? null,
    });
    edges.push({
      id: `live-edge:${item.id}`,
      source: edge.fromId ?? rootId,
      target: item.id,
      relationshipType: edge.relationshipType,
      label: edge.label,
      isFactual: edge.isFactual,
      confidence: edge.confidence,
      provenance: edge.isFactual ? "WIKIDATA" : "INFERRED_RULE",
      explanation: edge.explanation,
    });
  }

  // Real factual TV cast members (via TVMaze — e.g. White Lotus cast portraits!)
  if (exactRoot?.kind === "TV_SHOW" || tvCast.length > 0 && shows.some((s) => s.title.toLowerCase().includes(term.toLowerCase()))) {
    for (const member of tvCast) {
      addNode(
        {
          id: `tvcast:${slugify(member.name)}`,
          title: member.name,
          kind: "PERSON",
          subtitle: `Cast · ${member.character}`,
          summary: `Portrays ${member.character} in ${rootNode.title}.`,
          year: null,
          artworkUrl: member.portrait,
          isLowResPoster: false,
          source: "TVMAZE",
          sourceUrl: member.url || null,
          depth: 1,
        },
        {
          relationshipType: "STARS",
          label: "Cast Member",
          isFactual: true,
          confidence: 0.96,
          explanation: `Credited cast member playing ${member.character} in "${rootNode.title}" (via TVMaze).`,
        },
      );
    }
  }

  // Factual Wikipedia cross-references (directors, composers, source books, related films!)
  for (const rel of wiki.related) {
    const inferredKind: EntityKind = /director|composer|actor|writer|author|singer|musician/i.test(rel.subtitle)
      ? "PERSON"
      : /album|soundtrack/i.test(rel.subtitle)
        ? "ALBUM"
        : /series|television/i.test(rel.subtitle)
          ? "TV_SHOW"
          : "MOVIE";
    addNode(
      {
        id: `wiki-rel:${slugify(rel.title)}`,
        title: rel.title,
        kind: inferredKind,
        subtitle: rel.subtitle,
        summary: rel.summary,
        year: null,
        artworkUrl: rel.artworkUrl,
        isLowResPoster: rel.isLowRes,
        source: "WIKIPEDIA",
        sourceUrl: rel.url,
        depth: 1,
      },
      {
        relationshipType: inferredKind === "PERSON" ? "DIRECTED_BY" : "INFLUENCED_BY",
        label: inferredKind === "PERSON" ? "Linked Creator" : "Wiki Reference",
        isFactual: true,
        confidence: 0.9,
        explanation: `Directly linked inside "${rootNode.title}"'s Wikipedia entry (${rel.subtitle}).`,
      },
    );
  }

  // Playable songs & soundtrack cues (iTunes 1200x1200 + 30s audio preview!)
  for (const song of songs.slice(0, 4)) {
    addNode(
      {
        id: song.id,
        title: song.title,
        kind: "TRACK",
        subtitle: song.subtitle,
        summary: song.summary,
        year: song.year,
        artworkUrl: song.artworkUrl,
        previewUrl: song.previewUrl,
        isLowResPoster: false,
        source: song.source,
        sourceUrl: song.sourceUrl,
        depth: 1,
      },
      {
        relationshipType: "FEATURES_TRACK",
        label: "Audio Echo",
        isFactual: true,
        confidence: 0.82,
        explanation: `Related track or soundtrack cue discovered on iTunes for "${term}".`,
      },
    );
  }

  // Albums
  for (const album of albums.slice(0, 3)) {
    addNode(
      {
        id: album.id,
        title: album.title,
        kind: "ALBUM",
        subtitle: album.subtitle,
        summary: album.summary,
        year: album.year,
        artworkUrl: album.artworkUrl,
        isLowResPoster: false,
        source: album.source,
        sourceUrl: album.sourceUrl,
        depth: 1,
      },
      {
        relationshipType: "SOUNDTRACK_OF",
        label: "Album / Score",
        isFactual: false,
        confidence: 0.74,
        explanation: `Album or soundtrack release echoing "${term}".`,
      },
    );
  }

  // Artists (HD 1000x1000 Deezer portraits!)
  for (const artist of artists.slice(0, 2)) {
    addNode(
      {
        id: artist.id,
        title: artist.title,
        kind: "ORGANIZATION",
        subtitle: artist.subtitle,
        summary: artist.summary,
        year: null,
        artworkUrl: artist.artworkUrl,
        isLowResPoster: false,
        source: artist.source,
        sourceUrl: artist.sourceUrl,
        depth: 2,
      },
      {
        relationshipType: "CULTURAL_ECHO",
        label: "Related Artist",
        isFactual: false,
        confidence: 0.68,
        explanation: `Artist surfaced via cross-media query for "${term}".`,
      },
    );
  }

  // TV shows
  for (const tv of shows.slice(0, 2)) {
    addNode(
      {
        id: tv.id,
        title: tv.title,
        kind: "TV_SHOW",
        subtitle: tv.subtitle,
        summary: tv.summary,
        year: tv.year,
        artworkUrl: tv.artworkUrl,
        isLowResPoster: tv.isLowResPoster,
        source: tv.source,
        sourceUrl: tv.sourceUrl,
        depth: 2,
      },
      {
        relationshipType: "SIMILAR_ATMOSPHERE",
        label: "Series Echo",
        isFactual: false,
        confidence: 0.66,
        explanation: `TV series sharing title or thematic space with "${term}".`,
      },
    );
  }

  // Books
  for (const book of books.slice(0, 2)) {
    addNode(
      {
        id: book.id,
        title: book.title,
        kind: "MOVEMENT",
        subtitle: `Book · ${book.subtitle}`,
        summary: book.summary,
        year: book.year,
        artworkUrl: book.artworkUrl,
        isLowResPoster: false,
        source: book.source,
        sourceUrl: book.sourceUrl,
        depth: 2,
      },
      {
        relationshipType: "RELATED_MOOD",
        label: "Book Thread",
        isFactual: false,
        confidence: 0.64,
        explanation: `Book connected via title or thematic query for "${term}".`,
      },
    );
  }

  return NextResponse.json({
    root: rootNode,
    nodes,
    edges,
    depth,
    truncated: false,
    cached: false,
    mode: "live-universal",
    tookMs: Number((performance.now() - t0).toFixed(1)),
  });
}
