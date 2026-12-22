import Link from "next/link";

const NAV_LINKS = [
  ["Explore", "/explore"],
  ["Rabbit Hole", "/rabbit-hole"],
  ["Afterhours", "/afterhours"],
  ["Archive", "/archive"],
] as const;

export function SiteHeader({
  activePath,
  overlay = false,
}: {
  activePath?: string;
  overlay?: boolean;
}) {
  return (
    <header className={`cv-header ${overlay ? "cv-header--overlay" : ""}`}>
      <Link className="cv-wordmark" href="/" aria-label="Cultureverse home">
        CULTUREVERSE<span className="cv-dot" aria-hidden="true">.</span>
      </Link>
      <nav className="cv-nav" aria-label="Primary navigation">
        {NAV_LINKS.map(([label, href]) => (
          <Link
            key={href}
            href={href}
            className={activePath === href ? "is-current" : undefined}
            aria-current={activePath === href ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      <Link className="cv-header-search" href="/explore" aria-label="Search everything">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="10.8" cy="10.8" r="6.5" />
          <path d="m16 16 4.5 4.5" />
        </svg>
        <span>Search</span>
      </Link>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="cv-footer">
      <div className="cv-footer-top">
        <div>
          <p className="cv-kicker cv-kicker--red">[ CULTUREVERSE ]</p>
          <h2>
            One work. <em>Every thread.</em>
          </h2>
        </div>
        <div className="cv-footer-links">
          <Link href="/explore">Explore All</Link>
          <Link href="/rabbit-hole">Rabbit Hole</Link>
          <Link href="/afterhours">Afterhours</Link>
          <Link href="/archive">Archive</Link>
          <Link href="/capsules">Capsules</Link>
          <Link href="/universe">My Universe</Link>
          <Link href="/credits">Source Credits</Link>
        </div>
      </div>
      <div className="cv-footer-bottom">
        <span>© 2026 CULTUREVERSE</span>
        <span>WIKIPEDIA · TVMAZE · ITUNES · DEEZER · OPEN LIBRARY · TMDB</span>
      </div>
    </footer>
  );
}

export function DataSourceBadge({
  mode,
  label,
}: {
  mode: "live" | "preview";
  label?: string;
}) {
  return (
    <span className={`cv-badge cv-badge--${mode}`}>
      <i aria-hidden="true" />
      {label ?? (mode === "live" ? "LIVE GRAPH + CATALOG" : "LIVE ART + LOCAL GRAPH")}
    </span>
  );
}
