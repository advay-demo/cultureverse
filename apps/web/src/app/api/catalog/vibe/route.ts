import { type NextRequest, NextResponse } from "next/server";
import { SEED_ENTITIES, SEED_MOODS } from "@cultureverse/db/seed-data";
import {
  getHydratedSeedArtwork,
  type LiveCatalogItem,
  searchAllLiveCatalog,
} from "@/lib/live-catalog";

const STOP_WORDS = new Set([
  "a", "an", "the", "of", "in", "on", "at", "to", "for", "with", "and", "or", "but",
  "like", "feel", "feeling", "vibe", "vibes", "mood", "want", "something", "me", "my",
  "is", "are", "that", "this", "some", "very", "really", "kind", "give", "show", "about",
  "when", "while", "after", "into", "from", "by",
]);

/** Expands plain-English vibe phrases into helpful cross-media search queries */
const VIBE_EXPANSIONS: { match: RegExp; tags: string[]; movieQ: string; musicQ: string; tvQ: string; bookQ: string; moodSlugs: string[] }[] = [
  {
    match: /\b(rain|rainy|wet|storm|drizzle|umbrella)\b/i,
    tags: ["rain", "melancholic", "noir", "atmospheric"],
    movieQ: "rain neon noir",
    musicQ: "rainy night ambient",
    tvQ: "rain mystery",
    bookQ: "rainy city novel",
    moodSlugs: ["rainy-evening-in-tokyo", "empty-city-at-3-am"],
  },
  {
    match: /\b(tokyo|japan|japanese|kyoto|shibuya|neon|cyberpunk)\b/i,
    tags: ["japan", "neon", "urban night", "synth"],
    movieQ: "tokyo neon",
    musicQ: "tokyo synth night",
    tvQ: "tokyo",
    bookQ: "haruki murakami",
    moodSlugs: ["rainy-evening-in-tokyo", "empty-city-at-3-am"],
  },
  {
    match: /\b(lonely|alone|solitude|empty|3\s*am|midnight|insomnia|late\s*night)\b/i,
    tags: ["solitude", "late night", "quiet", "nocturnal"],
    movieQ: "night solitude",
    musicQ: "late night ambient",
    tvQ: "midnight noir",
    bookQ: "night solitude",
    moodSlugs: ["empty-city-at-3-am", "drifting-between-worlds"],
  },
  {
    match: /\b(summer|nostalgia|nostalgic|childhood|warm|sun|sunset|beach|coast|road\s*trip|drive)\b/i,
    tags: ["summer", "nostalgia", "warm analog", "horizon"],
    movieQ: "coming of age summer",
    musicQ: "summer nostalgia indie",
    tvQ: "summer coming of age",
    bookQ: "summer nostalgia",
    moodSlugs: ["summer-nostalgia"],
  },
  {
    match: /\b(dark|creepy|disturbing|eerie|horror|weird|surreal|uncanny|dream|lynch|psychological)\b/i,
    tags: ["uncanny", "dream logic", "psychological", "shadow"],
    movieQ: "surreal psychological thriller",
    musicQ: "dark trip hop",
    tvQ: "dark psychological mystery",
    bookQ: "surreal uncanny fiction",
    moodSlugs: ["beautifully-disturbing", "drifting-between-worlds"],
  },
  {
    match: /\b(space|sci-?fi|cosmic|stars|future|alien|lonely planet|interstellar)\b/i,
    tags: ["cosmic", "sci-fi", "ambient space", "speculative"],
    movieQ: "atmospheric sci fi space",
    musicQ: "space ambient synthesizer",
    tvQ: "sci fi mystery",
    bookQ: "science fiction space",
    moodSlugs: ["drifting-between-worlds", "empty-city-at-3-am"],
  },
  {
    match: /\b(cozy|warm|coffee|cafe|paris|france|autumn|fall|bookstore|soft|gentle)\b/i,
    tags: ["cozy", "soft light", "european", "intimate"],
    movieQ: "french romance paris",
    musicQ: "paris cafe jazz bossa",
    tvQ: "cozy mystery",
    bookQ: "paris cafe",
    moodSlugs: ["summer-nostalgia"],
  },
  {
    match: /\b(sad|heartbreak|breakup|grief|crying|melancholy|blue|longing|yearning)\b/i,
    tags: ["longing", "melancholy", "tender", "quiet ache"],
    movieQ: "romantic longing drama",
    musicQ: "melancholic indie ballad",
    tvQ: "emotional drama",
    bookQ: "melancholic love novel",
    moodSlugs: ["rainy-evening-in-tokyo", "summer-nostalgia"],
  },
  {
    match: /\b(train|transit|airport|travel|city|walk|wandering|hotel|lost)\b/i,
    tags: ["transit", "liminal", "wandering", "in-between"],
    movieQ: "lost city travel",
    musicQ: "ambient travel electronic",
    tvQ: "mystery hotel",
    bookQ: "travel city novel",
    moodSlugs: ["drifting-between-worlds", "rainy-evening-in-tokyo"],
  },
  {
    match: /\b(hype|energy|fast|electric|club|dance|adrenaline|rage|workout)\b/i,
    tags: ["electric", "kinetic", "high pulse", "nocturnal beat"],
    movieQ: "neon action thriller",
    musicQ: "electronic club rave",
    tvQ: "thriller heist",
    bookQ: "cyberpunk thriller",
    moodSlugs: ["empty-city-at-3-am"],
  },
];

function extractKeywords(raw: string): string[] {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w))
    .slice(0, 6);
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawVibe = (searchParams.get("vibe") ?? "").trim().slice(0, 140);

  if (!rawVibe) {
    return NextResponse.json({
      vibe: "",
      interpretedTags: [],
      matchedMoods: [],
      curatedMatches: [],
      liveItems: [],
    });
  }

  const keywords = extractKeywords(rawVibe);
  const matchedExpansions = VIBE_EXPANSIONS.filter((exp) => exp.match.test(rawVibe));
  const tagSet = new Set<string>(keywords);
  const matchedMoodSlugs = new Set<string>();

  for (const exp of matchedExpansions) {
    for (const t of exp.tags) tagSet.add(t);
    for (const m of exp.moodSlugs) matchedMoodSlugs.add(m);
  }

  const movieQuery = matchedExpansions[0]?.movieQ ?? rawVibe;
  const musicQuery = matchedExpansions[0]?.musicQ ?? rawVibe;
  const tvQuery = matchedExpansions[0]?.tvQ ?? (keywords.slice(0, 2).join(" ") || rawVibe);
  const bookQuery = matchedExpansions[0]?.bookQ ?? (keywords.slice(0, 2).join(" ") || rawVibe);

  const [artwork, movies, songs, albums, tv, books] = await Promise.all([
    getHydratedSeedArtwork(),
    searchAllLiveCatalog(movieQuery, "movie"),
    searchAllLiveCatalog(musicQuery, "song"),
    searchAllLiveCatalog(musicQuery, "album"),
    searchAllLiveCatalog(tvQuery, "tv"),
    searchAllLiveCatalog(bookQuery, "book"),
  ]);

  // Score curated graph works transparently against the user's vibe keywords & inferred mood fields
  const curatedMatches = SEED_ENTITIES.map((entity) => {
    const haystack = [
      entity.title,
      entity.subtitle ?? "",
      entity.summary,
      ...(entity.genreSlugs ?? []),
      ...(entity.moodSlugs ?? []),
    ]
      .join(" ")
      .toLowerCase();

    const hits: string[] = [];
    let score = 0;

    for (const kw of keywords) {
      if (haystack.includes(kw)) {
        score += 18;
        hits.push(kw);
      }
    }
    for (const mSlug of entity.moodSlugs ?? []) {
      if (matchedMoodSlugs.has(mSlug)) {
        score += 24;
        const moodLabel = SEED_MOODS.find((m) => m.slug === mSlug)?.label;
        if (moodLabel && !hits.includes(moodLabel)) hits.push(moodLabel);
      }
    }
    if (score === 0) return null;

    const art = artwork[entity.slug];
    return {
      slug: entity.slug,
      title: entity.title,
      subtitle: entity.subtitle ?? entity.kind,
      kind: entity.kind,
      year: entity.year ?? null,
      summary: entity.summary,
      artworkUrl: art?.artworkUrl ?? null,
      isLowResPoster: art?.isLowResPoster ?? false,
      previewUrl: art?.previewUrl ?? null,
      score: Math.min(99, score),
      reasons: hits.slice(0, 3),
    };
  })
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  const liveItems: LiveCatalogItem[] = [
    ...movies.slice(0, 6),
    ...songs.slice(0, 6),
    ...albums.slice(0, 4),
    ...tv.slice(0, 4),
    ...books.slice(0, 4),
  ];

  return NextResponse.json({
    vibe: rawVibe,
    interpretedTags: [...tagSet].slice(0, 8),
    matchedMoods: [...matchedMoodSlugs].map(
      (slug) => SEED_MOODS.find((m) => m.slug === slug)?.label ?? slug,
    ),
    curatedMatches,
    liveItems,
  });
}
