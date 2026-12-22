import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

export default function CreditsPage() {
  return (
    <div className="cv-shell">
      <SiteHeader />
      <main id="main-content">
        <section className="pg-hero pg-hero--gallery">
          <p className="cv-kicker cv-kicker--red">[ ATTRIBUTION &amp; PROVENANCE ]</p>
          <h1>
            SOURCE <em>credits.</em>
          </h1>
          <p className="pg-lead">
            Cultureverse labels factual credits and inferred discovery bridges separately and credits every upstream catalog powering live search, artwork, and previews.
          </p>
        </section>

        <section className="pg-band pg-band--paper">
          <dl className="artbook-dl" style={{ maxWidth: "56rem" }}>
            <div>
              <dt>Wikipedia</dt>
              <dd>Film posters, creator portraits, and concise summaries fetched via the MediaWiki API (<code>pilicense=any</code>).</dd>
            </div>
            <div>
              <dt>iTunes Search API</dt>
              <dd>Albums, songs, artists, 600×600 sleeve artwork, and official 30-second AAC audio previews.</dd>
            </div>
            <div>
              <dt>TVMaze</dt>
              <dd>Television series search, premiere years, summaries, and poster artwork (CC BY-SA).</dd>
            </div>
            <div>
              <dt>TMDB</dt>
              <dd>Supported server-side in both live search and the background ingestion worker when <code>TMDB_API_READ_ACCESS_TOKEN</code> is configured. Not endorsed or certified by TMDB.</dd>
            </div>
            <div>
              <dt>MusicBrainz</dt>
              <dd>Artist and release-group metadata queued at ~1 request/second with descriptive User-Agent in the background worker.</dd>
            </div>
            <div>
              <dt>Wikidata</dt>
              <dd>Background-only movement and country enrichment cached in PostgreSQL <code>provider_cache</code>.</dd>
            </div>
          </dl>

          <Link href="/explore" className="btn-cv btn-cv--dark" style={{ marginTop: "2rem" }}>
            Return to Explore ↗
          </Link>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
