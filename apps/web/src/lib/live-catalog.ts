export interface LiveCatalogItem {
  id: string;
  slug: string;
  kind: "MOVIE" | "TV_SHOW" | "ALBUM" | "TRACK" | "PERSON" | "ORGANIZATION" | "BOOK" | "MOVEMENT";
  title: string;
  subtitle: string;
  summary: string;
  year: number | null;
  artworkUrl: string | null;
  /** True when artwork is native low-res (e.g. Wikipedia fair-use 265px) so UI frames it sharply instead of stretching it blurry. */
  isLowResPoster?: boolean;
  previewUrl: string | null;
  source: "CURATED" | "ITUNES" | "DEEZER" | "TVMAZE" | "OPENLIBRARY" | "WIKIPEDIA" | "TMDB";
  sourceUrl: string | null;
  genres: string[];
  accentTone: "paper" | "acid" | "orange" | "pink" | "blue" | "violet";
  href: string;
}

export interface HydratedArtworkEntry {
  artworkUrl: string | null;
  width: number | null;
  height: number | null;
  isLowResPoster: boolean;
  previewUrl: string | null;
  source: "WIKIPEDIA" | "ITUNES" | "DEEZER" | "TVMAZE" | "SEED";
}

const WIKI_USER_AGENT = "Cultureverse/0.3.0 (https://cultureverse.local; demo@cultureverse.local)";

const WIKI_TITLE_BY_SLUG: Record<string, string> = {
  "in-the-mood-for-love": "In the Mood for Love",
  "chungking-express": "Chungking Express",
  "lost-in-translation": "Lost in Translation (film)",
  "blade-runner": "Blade Runner",
  "blade-runner-2049": "Blade Runner 2049",
  "mulholland-drive": "Mulholland Drive (film)",
  "spirited-away": "Spirited Away",
  stalker: "Stalker (1979 film)",
  parasite: "Parasite (2019 film)",
  "cleo-from-5-to-7": "Cléo from 5 to 7",
  "the-gleaners-and-i": "The Gleaners and I",
  drive: "Drive (2011 film)",
  "twin-peaks": "Twin Peaks",
  "moon-safari": "Moon Safari",
  mezzanine: "Mezzanine (album)",
  dummy: "Dummy (album)",
  "music-for-airports": "Ambient 1: Music for Airports",
  "blade-runner-soundtrack": "Blade Runner (soundtrack)",
  "kid-a": "Kid A",
  "wong-kar-wai": "Wong Kar-wai",
  "christopher-doyle": "Christopher Doyle",
  "shigeru-umebayashi": "Shigeru Umebayashi",
  "david-lynch": "David Lynch",
  "angelo-badalamenti": "Angelo Badalamenti",
  "sofia-coppola": "Sofia Coppola",
  "ridley-scott": "Ridley Scott",
  "denis-villeneuve": "Denis Villeneuve",
  vangelis: "Vangelis",
  "hayao-miyazaki": "Hayao Miyazaki",
  "joe-hisaishi": "Joe Hisaishi",
  "andrei-tarkovsky": "Andrei Tarkovsky",
  "bong-joon-ho": "Bong Joon-ho",
  "agnes-varda": "Agnès Varda",
  "nicolas-winding-refn": "Nicolas Winding Refn",
  air: "Air (French band)",
  "massive-attack": "Massive Attack",
  portishead: "Portishead (band)",
  "brian-eno": "Brian Eno",
  radiohead: "Radiohead",
  "hong-kong-second-wave": "Hong Kong Second Wave",
  "french-new-wave": "French New Wave",
  "trip-hop-movement": "Trip hop",
  "ambient-movement": "Ambient music",
};

const TRACK_PREVIEW_QUERY_BY_SLUG: Record<string, string> = {
  "yumejis-theme": "Yumeji's Theme Shigeru Umebayashi",
  "laura-palmers-theme": "Laura Palmer's Theme Angelo Badalamenti",
  "tears-in-rain": "Tears in Rain Vangelis",
  "one-summers-day": "One Summer's Day Joe Hisaishi",
  "moon-safari": "La Femme d'Argent Air",
  mezzanine: "Teardrop Massive Attack",
  dummy: "Glory Box Portishead",
  "music-for-airports": "1/1 Brian Eno",
  "blade-runner-soundtrack": "Blade Runner Blues Vangelis",
  "kid-a": "Everything In Its Right Place Radiohead",
};

function upscaleItunesArt(url: string | undefined): string | null {
  if (!url) return null;
  // Apple Music CDN delivers razor-sharp 1200x1200 retina sleeves
  return url.replace(/\d+x\d+bb\./, "1200x1200bb.");
}

function stripHtml(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function buildDiscoverHref(item: Omit<LiveCatalogItem, "href">): string {
  const qs = new URLSearchParams({
    title: item.title,
    kind: item.kind,
    sub: item.subtitle,
    source: item.source,
  });
  if (item.year) qs.set("year", String(item.year));
  if (item.artworkUrl) qs.set("art", item.artworkUrl);
  if (item.isLowResPoster) qs.set("lowres", "1");
  if (item.summary) qs.set("summary", item.summary.slice(0, 320));
  if (item.previewUrl) qs.set("preview", item.previewUrl);
  if (item.sourceUrl) qs.set("url", item.sourceUrl);
  return `/discover?${qs.toString()}`;
}

export async function getHydratedSeedArtwork(): Promise<Record<string, HydratedArtworkEntry>> {
  const result: Record<string, HydratedArtworkEntry> = {};

  const entries = Object.entries(WIKI_TITLE_BY_SLUG);
  const titleToSlugs = new Map<string, string[]>();
  for (const [slug, title] of entries) {
    const arr = titleToSlugs.get(title) ?? [];
    arr.push(slug);
    titleToSlugs.set(title, arr);
  }

  const allTitles = [...titleToSlugs.keys()];
  const chunks: string[][] = [];
  for (let i = 0; i < allTitles.length; i += 24) {
    chunks.push(allTitles.slice(i, i + 24));
  }

  // 1. Batch Wikipedia poster/portrait lookup WITH exact natural dimensions
  await Promise.all(
    chunks.map(async (chunk) => {
      try {
        const url = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
          chunk.join("|"),
        )}&prop=pageimages&pilicense=any&piprop=thumbnail|original&pithumbsize=1200&redirects=1&format=json`;
        const res = await fetch(url, {
          headers: { "User-Agent": WIKI_USER_AGENT },
          next: { revalidate: 86400 },
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          query?: {
            normalized?: { from: string; to: string }[];
            redirects?: { from: string; to: string }[];
            pages?: Record<
              string,
              {
                title: string;
                thumbnail?: { source?: string; width?: number; height?: number };
                original?: { source?: string; width?: number; height?: number };
              }
            >;
          };
        };

        const remap = new Map<string, string>();
        for (const item of json.query?.normalized ?? []) remap.set(item.to, item.from);
        for (const item of json.query?.redirects ?? []) {
          remap.set(item.to, remap.get(item.from) ?? item.from);
        }

        for (const page of Object.values(json.query?.pages ?? {})) {
          const width = page.original?.width ?? page.thumbnail?.width ?? null;
          const height = page.original?.height ?? page.thumbnail?.height ?? null;
          // Use full original when free HD; use thumbnail when giant (>1600px)
          const img =
            width && width > 1600
              ? page.thumbnail?.source ?? page.original?.source ?? null
              : page.original?.source ?? page.thumbnail?.source ?? null;
          if (!img) continue;
          const isLowRes = width !== null && width < 500;
          const mappedTitle = remap.get(page.title) ?? page.title;
          const slugs = [
            ...(titleToSlugs.get(page.title) ?? []),
            ...(titleToSlugs.get(mappedTitle) ?? []),
          ];
          for (const slug of slugs) {
            result[slug] = {
              artworkUrl: img,
              width,
              height,
              isLowResPoster: isLowRes,
              previewUrl: result[slug]?.previewUrl ?? null,
              source: "WIKIPEDIA",
            };
          }
        }
      } catch {
        // graceful fallback
      }
    }),
  );

  // 2. Full HD untouched TV poster for Twin Peaks from TVMaze
  try {
    const res = await fetch("https://api.tvmaze.com/search/shows?q=twin+peaks", {
      next: { revalidate: 86400 },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        show?: { image?: { original?: string; medium?: string } };
      }[];
      const img = data[0]?.show?.image?.original;
      if (img) {
        result["twin-peaks"] = {
          artworkUrl: img,
          width: 1000,
          height: 1500,
          isLowResPoster: false,
          previewUrl: null,
          source: "TVMAZE",
        };
      }
    }
  } catch {
    // ignore
  }

  // 3. Upgrade ALL album sleeves & soundtrack cues to razor-sharp 1200x1200 Apple Music artwork + 30s previews
  await Promise.all(
    Object.entries(TRACK_PREVIEW_QUERY_BY_SLUG).map(async ([slug, query]) => {
      try {
        const res = await fetch(
          `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=1`,
          { next: { revalidate: 86400 } },
        );
        if (!res.ok) return;
        const json = (await res.json()) as {
          results?: { artworkUrl100?: string; previewUrl?: string }[];
        };
        const hit = json.results?.[0];
        if (!hit) return;
        result[slug] = {
          artworkUrl: upscaleItunesArt(hit.artworkUrl100) ?? result[slug]?.artworkUrl ?? null,
          width: 1200,
          height: 1200,
          isLowResPoster: false,
          previewUrl: hit.previewUrl ?? result[slug]?.previewUrl ?? null,
          source: "ITUNES",
        };
      } catch {
        // ignore
      }
    }),
  );

  // 4. Optional TMDB upgrade for razor-sharp w780 cinema posters when TMDB_API_READ_ACCESS_TOKEN is set
  const tmdbToken = process.env.TMDB_API_READ_ACCESS_TOKEN;
  if (tmdbToken) {
    const tmdbMovies = [
      ["in-the-mood-for-love", "In the Mood for Love"],
      ["chungking-express", "Chungking Express"],
      ["lost-in-translation", "Lost in Translation"],
      ["blade-runner", "Blade Runner"],
      ["blade-runner-2049", "Blade Runner 2049"],
      ["mulholland-drive", "Mulholland Drive"],
      ["spirited-away", "Spirited Away"],
      ["stalker", "Stalker"],
      ["parasite", "Parasite"],
      ["cleo-from-5-to-7", "Cleo from 5 to 7"],
      ["drive", "Drive"],
    ] as const;
    await Promise.all(
      tmdbMovies.map(async ([slug, title]) => {
        try {
          const r = await fetch(
            `https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(title)}&page=1`,
            {
              headers: { Authorization: `Bearer ${tmdbToken}`, Accept: "application/json" },
              next: { revalidate: 86400 },
            },
          );
          if (!r.ok) return;
          const j = (await r.json()) as {
            results?: { poster_path?: string | null; backdrop_path?: string | null }[];
          };
          const best = j.results?.[0];
          if (best?.poster_path) {
            result[slug] = {
              artworkUrl: `https://image.tmdb.org/t/p/w780${best.poster_path}`,
              width: 780,
              height: 1170,
              isLowResPoster: false,
              previewUrl: null,
              source: "WIKIPEDIA",
            };
          }
        } catch {
          // ignore
        }
      }),
    );
  }

  return result;
}

export async function searchItunesMusic(
  term: string,
  entity: "song" | "album",
  limit = 16,
): Promise<LiveCatalogItem[]> {
  try {
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=${entity}&limit=${limit}`,
      { next: { revalidate: 1800 } },
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      results?: {
        trackId?: number;
        collectionId?: number;
        trackName?: string;
        collectionName?: string;
        artistName?: string;
        releaseDate?: string;
        primaryGenreName?: string;
        artworkUrl100?: string;
        previewUrl?: string;
        trackViewUrl?: string;
        collectionViewUrl?: string;
      }[];
    };

    return (json.results ?? []).map((item, idx) => {
      const year = item.releaseDate ? Number.parseInt(item.releaseDate.slice(0, 4), 10) : null;
      const art = upscaleItunesArt(item.artworkUrl100);
      if (entity === "song") {
        const title = item.trackName ?? item.collectionName ?? "Untitled track";
        const base: Omit<LiveCatalogItem, "href"> = {
          id: `itunes:song:${item.trackId ?? idx}`,
          slug: `song-${slugify(title)}-${item.trackId ?? idx}`,
          kind: "TRACK",
          title,
          subtitle: [item.artistName, item.collectionName].filter(Boolean).join(" · "),
          summary: `Song by ${item.artistName ?? "recording artist"}${item.collectionName ? ` from ${item.collectionName}` : ""}${year ? ` (${year})` : ""}.`,
          year: Number.isFinite(year) ? year : null,
          artworkUrl: art,
          isLowResPoster: false,
          previewUrl: item.previewUrl ?? null,
          source: "ITUNES",
          sourceUrl: item.trackViewUrl ?? null,
          genres: item.primaryGenreName ? [item.primaryGenreName] : [],
          accentTone: "blue",
        };
        return { ...base, href: buildDiscoverHref(base) };
      }
      const title = item.collectionName ?? "Untitled album";
      const base: Omit<LiveCatalogItem, "href"> = {
        id: `itunes:album:${item.collectionId ?? idx}`,
        slug: `album-${slugify(title)}-${item.collectionId ?? idx}`,
        kind: "ALBUM",
        title,
        subtitle: [item.artistName, year].filter(Boolean).join(" · "),
        summary: `Album by ${item.artistName ?? "recording artist"}${item.primaryGenreName ? ` · ${item.primaryGenreName}` : ""}.`,
        year: Number.isFinite(year) ? year : null,
        artworkUrl: art,
        isLowResPoster: false,
        previewUrl: null,
        source: "ITUNES",
        sourceUrl: item.collectionViewUrl ?? null,
        genres: item.primaryGenreName ? [item.primaryGenreName] : [],
        accentTone: "orange",
      };
      return { ...base, href: buildDiscoverHref(base) };
    });
  } catch {
    return [];
  }
}

export async function searchDeezerArtists(term: string, limit = 14): Promise<LiveCatalogItem[]> {
  try {
    const res = await fetch(
      `https://api.deezer.com/search/artist?q=${encodeURIComponent(term)}&limit=${limit}`,
      { next: { revalidate: 3600 } },
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      data?: { id: number; name: string; link?: string; picture_xl?: string; picture_big?: string; nb_fan?: number }[];
    };
    return (json.data ?? []).map((artist) => {
      const base: Omit<LiveCatalogItem, "href"> = {
        id: `deezer:artist:${artist.id}`,
        slug: `artist-${slugify(artist.name)}-${artist.id}`,
        kind: "ORGANIZATION",
        title: artist.name,
        subtitle: artist.nb_fan ? `Artist · ${artist.nb_fan.toLocaleString()} fans` : "Recording Artist",
        summary: `Recording artist indexed via Deezer catalog with high-resolution portrait photography.`,
        year: null,
        artworkUrl: artist.picture_xl ?? artist.picture_big ?? null,
        isLowResPoster: false,
        previewUrl: null,
        source: "DEEZER",
        sourceUrl: artist.link ?? null,
        genres: [],
        accentTone: "pink",
      };
      return { ...base, href: buildDiscoverHref(base) };
    });
  } catch {
    return [];
  }
}

export async function searchTvMaze(term: string, limit = 16): Promise<LiveCatalogItem[]> {
  try {
    const res = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(term)}`, {
      next: { revalidate: 1800 },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      show: {
        id: number;
        name: string;
        premiered?: string | null;
        summary?: string | null;
        genres?: string[];
        url?: string;
        image?: { original?: string; medium?: string } | null;
        network?: { name?: string } | null;
        webChannel?: { name?: string } | null;
      };
    }[];

    return data.slice(0, limit).map(({ show }) => {
      const year = show.premiered ? Number.parseInt(show.premiered.slice(0, 4), 10) : null;
      const network = show.network?.name ?? show.webChannel?.name ?? "Series";
      const base: Omit<LiveCatalogItem, "href"> = {
        id: `tvmaze:${show.id}`,
        slug: `tv-${slugify(show.name)}-${show.id}`,
        kind: "TV_SHOW",
        title: show.name,
        subtitle: [network, year].filter(Boolean).join(" · "),
        summary: stripHtml(show.summary).slice(0, 260) || "Television series.",
        year: Number.isFinite(year) ? year : null,
        artworkUrl: show.image?.original ?? show.image?.medium ?? null,
        isLowResPoster: !show.image?.original && Boolean(show.image?.medium),
        previewUrl: null,
        source: "TVMAZE",
        sourceUrl: show.url ?? null,
        genres: show.genres ?? [],
        accentTone: "violet",
      };
      return { ...base, href: buildDiscoverHref(base) };
    });
  } catch {
    return [];
  }
}

export async function searchOpenLibraryBooks(term: string, limit = 12): Promise<LiveCatalogItem[]> {
  try {
    const res = await fetch(
      `https://openlibrary.org/search.json?q=${encodeURIComponent(term)}&limit=${limit}&fields=key,title,author_name,first_publish_year,cover_i,subject`,
      { next: { revalidate: 3600 } },
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      docs?: {
        key: string;
        title: string;
        author_name?: string[];
        first_publish_year?: number;
        cover_i?: number;
        subject?: string[];
      }[];
    };
    return (json.docs ?? [])
      .filter((d) => Boolean(d.title))
      .map((doc, idx) => {
        const author = doc.author_name?.[0] ?? "Author";
        const art = doc.cover_i
          ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`
          : null;
        const base: Omit<LiveCatalogItem, "href"> = {
          id: `ol:${doc.key ?? idx}`,
          slug: `book-${slugify(doc.title)}-${idx}`,
          kind: "BOOK",
          title: doc.title,
          subtitle: [author, doc.first_publish_year].filter(Boolean).join(" · "),
          summary: `Book by ${author}${doc.first_publish_year ? `, first published in ${doc.first_publish_year}` : ""}.`,
          year: doc.first_publish_year ?? null,
          artworkUrl: art,
          isLowResPoster: false,
          previewUrl: null,
          source: "OPENLIBRARY",
          sourceUrl: doc.key ? `https://openlibrary.org${doc.key}` : null,
          genres: (doc.subject ?? []).slice(0, 3),
          accentTone: "paper",
        };
        return { ...base, href: buildDiscoverHref(base) };
      });
  } catch {
    return [];
  }
}

export async function searchWikipediaFilms(term: string, limit = 14): Promise<LiveCatalogItem[]> {
  try {
    // Prefer TMDB HD (w780 posters!) automatically whenever key is configured in .env
    const tmdbToken = process.env.TMDB_API_READ_ACCESS_TOKEN;
    if (tmdbToken) {
      const tmdbRes = await fetch(
        `https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(term)}&page=1`,
        {
          headers: { Authorization: `Bearer ${tmdbToken}`, Accept: "application/json" },
          next: { revalidate: 1800 },
        },
      );
      if (tmdbRes.ok) {
        const json = (await tmdbRes.json()) as {
          results?: {
            id: number;
            title: string;
            overview?: string;
            release_date?: string;
            poster_path?: string | null;
          }[];
        };
        if ((json.results ?? []).length > 0) {
          return json.results!.slice(0, limit).map((m) => {
            const base: Omit<LiveCatalogItem, "href"> = {
              id: `tmdb:movie:${m.id}`,
              slug: `movie-${slugify(m.title)}-${m.id}`,
              kind: "MOVIE",
              title: m.title,
              subtitle: m.release_date ? `Film · ${m.release_date.slice(0, 4)}` : "Film",
              summary: m.overview ?? "Feature film.",
              year: m.release_date ? Number.parseInt(m.release_date.slice(0, 4), 10) : null,
              artworkUrl: m.poster_path ? `https://image.tmdb.org/t/p/w780${m.poster_path}` : null,
              isLowResPoster: false,
              previewUrl: null,
              source: "TMDB",
              sourceUrl: `https://www.themoviedb.org/movie/${m.id}`,
              genres: [],
              accentTone: "orange",
            };
            return { ...base, href: buildDiscoverHref(base) };
          });
        }
      }
    }

    // Dual Wikipedia query: exact term + film-biased term so ANY movie, director, or work matches!
    const url = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      `${term} (film OR movie OR cinema)`,
    )}&gsrlimit=${limit}&prop=pageimages|extracts|description&pilicense=any&piprop=thumbnail|original&pithumbsize=900&exintro=1&explaintext=1&exsentences=2&format=json`;
    const res = await fetch(url, {
      headers: { "User-Agent": WIKI_USER_AGENT },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            pageid: number;
            title: string;
            index?: number;
            description?: string;
            extract?: string;
            thumbnail?: { source?: string; width?: number };
            original?: { source?: string; width?: number };
          }
        >;
      };
    };

    const pages = Object.values(json.query?.pages ?? {}).sort(
      (a, b) => (a.index ?? 99) - (b.index ?? 99),
    );

    return pages.map((page) => {
      const desc = page.description ?? "";
      const yearMatch = `${desc} ${page.extract ?? ""}`.match(/\b(19\d\d|20[0-2]\d)\b/);
      const year = yearMatch ? Number.parseInt(yearMatch[1], 10) : null;
      const naturalW = page.original?.width ?? page.thumbnail?.width ?? null;
      const artworkUrl =
        naturalW && naturalW > 1400
          ? page.thumbnail?.source ?? page.original?.source ?? null
          : page.original?.source ?? page.thumbnail?.source ?? null;

      const base: Omit<LiveCatalogItem, "href"> = {
        id: `wiki:${page.pageid}`,
        slug: `wiki-${slugify(page.title)}`,
        kind: /album/i.test(desc)
          ? "ALBUM"
          : /television|tv series/i.test(desc)
            ? "TV_SHOW"
            : /director|actor|composer|filmmaker|singer|musician/i.test(desc)
              ? "PERSON"
              : "MOVIE",
        title: page.title,
        subtitle: desc || (year ? `Cinema · ${year}` : "Film & Culture"),
        summary: (page.extract ?? "").slice(0, 280) || "Indexed via Wikipedia.",
        year,
        artworkUrl,
        isLowResPoster: naturalW !== null && naturalW < 500,
        previewUrl: null,
        source: "WIKIPEDIA",
        sourceUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, "_"))}`,
        genres: [],
        accentTone: "paper",
      };
      return { ...base, href: buildDiscoverHref(base) };
    });
  } catch {
    return [];
  }
}

export async function searchAllLiveCatalog(
  query: string,
  type: "all" | "movie" | "tv" | "album" | "song" | "artist" | "book" = "all",
): Promise<LiveCatalogItem[]> {
  const term = query.trim();
  if (!term) return [];

  const tasks: Promise<LiveCatalogItem[]>[] = [];
  if (type === "all" || type === "movie")
    tasks.push(searchWikipediaFilms(term, type === "all" ? 10 : 18));
  if (type === "all" || type === "tv")
    tasks.push(searchTvMaze(term, type === "all" ? 10 : 18));
  if (type === "all" || type === "album")
    tasks.push(searchItunesMusic(term, "album", type === "all" ? 10 : 18));
  if (type === "all" || type === "song")
    tasks.push(searchItunesMusic(term, "song", type === "all" ? 12 : 20));
  if (type === "all" || type === "artist")
    tasks.push(searchDeezerArtists(term, type === "all" ? 6 : 16));
  if (type === "all" || type === "book")
    tasks.push(searchOpenLibraryBooks(term, type === "all" ? 6 : 14));

  const batches = await Promise.all(tasks);
  return batches.flat();
}
