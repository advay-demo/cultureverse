import { Suspense } from "react";
import { CosmicPreview } from "@/components/cosmic-preview";
import { HomeHero, type CalmHeroSlide } from "@/components/home-hero";
import { HomeShelf } from "@/components/home-shelf";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { fetchGraph } from "@/lib/api";
import { getHydratedSeedArtwork, searchAllLiveCatalog } from "@/lib/live-catalog";

async function HomeContent() {
  const [artwork, tv, albums, songs, books, movies, graphRes] = await Promise.all([
    getHydratedSeedArtwork(),
    searchAllLiveCatalog("twin peaks", "tv"),
    searchAllLiveCatalog("radiohead", "album"),
    searchAllLiveCatalog("massive attack", "song"),
    searchAllLiveCatalog("dune", "book"),
    searchAllLiveCatalog("christopher nolan", "movie"),
    fetchGraph({ slug: "in-the-mood-for-love", depth: 2, limit: 20, factMode: "all" }),
  ]);

  // STRICTLY high-resolution (>= 660px) imagery for the full-bleed hero — ZERO blurry posters!
  const heroCandidates: CalmHeroSlide[] = [
    {
      label: "Radiohead",
      sub: "5940×2160 archival photography",
      artworkUrl: artwork.radiohead?.artworkUrl ?? "",
      slug: "radiohead",
    },
    {
      label: "Portishead",
      sub: "Bristol Sound · live archive",
      artworkUrl: artwork.portishead?.artworkUrl ?? "",
      slug: "portishead",
    },
    {
      label: "Twin Peaks",
      sub: "David Lynch · TV Series · 1990",
      artworkUrl: artwork["twin-peaks"]?.artworkUrl ?? "",
      slug: "twin-peaks",
    },
    {
      label: "Agnès Varda",
      sub: "French New Wave · Cinema",
      artworkUrl: artwork["agnes-varda"]?.artworkUrl ?? "",
      slug: "agnes-varda",
    },
  ].filter((slide) => Boolean(slide.artworkUrl));

  return (
    <>
      {/* Band 1: Calm, crystal-clear Hero answering "What is this?" in 2 seconds */}
      <HomeHero slides={heroCandidates} />

      {/* Band 2: The signature glowing Cosmic Constellation preview */}
      {graphRes.data ? <CosmicPreview graph={graphRes.data} /> : null}

      {/* Band 3: One uncluttered tabbed catalog shelf with crisp real posters & audio previews */}
      <HomeShelf
        shelves={{
          tv: tv.slice(0, 6),
          album: albums.slice(0, 6),
          song: songs.slice(0, 6),
          book: books.slice(0, 6),
          movie: movies.slice(0, 6),
        }}
      />
    </>
  );
}

export default function Home() {
  return (
    <div className="cv-shell">
      <SiteHeader activePath="/" overlay />
      <main id="main-content">
        <Suspense
          fallback={
            <div style={{ minHeight: "100vh", background: "#070709", display: "grid", placeItems: "center" }}>
              <p className="pg-meta">Loading Cultureverse…</p>
            </div>
          }
        >
          <HomeContent />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
