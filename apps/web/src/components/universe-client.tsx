"use client";

import Link from "next/link";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import type {
  AuthUser,
  CulturalDnaReport,
  LibraryEntryDto,
  TrailSummary,
} from "@cultureverse/types";
import { getApiBaseUrl } from "@/lib/api";
import { DataSourceBadge } from "./site-chrome";

function BreakdownBars({
  title,
  items,
}: {
  title: string;
  items: { label: string; count: number; share: number }[];
}) {
  return (
    <div className="facet-block">
      <h2>{title}</h2>
      {items.length === 0 ? (
        <p className="pg-meta">No explicit activity recorded yet.</p>
      ) : (
        items.map((item) => (
          <div key={item.label} className="meter-row">
            <label>{item.label}</label>
            <div className="meter-track">
              <div className="meter-fill meter-fill--cyan" style={{ width: `${item.share}%` }} />
            </div>
            <span className="meter-val">{item.share}%</span>
          </div>
        ))
      )}
    </div>
  );
}

export function UniverseClient() {
  const [apiMode, setApiMode] = useState<"live" | "preview">("preview");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [library, setLibrary] = useState<LibraryEntryDto[]>([]);
  const [trails, setTrails] = useState<TrailSummary[]>([]);
  const [dna, setDna] = useState<CulturalDnaReport | null>(null);

  const [authTab, setAuthTab] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  const loadPersonalData = useCallback(async () => {
    const base = getApiBaseUrl();
    const [libRes, trailRes, dnaRes] = await Promise.all([
      fetch(`${base}/v1/me/library`, { credentials: "include" }),
      fetch(`${base}/v1/me/trails`, { credentials: "include" }),
      fetch(`${base}/v1/me/dna`, { credentials: "include" }),
    ]);
    if (libRes.ok) setLibrary(((await libRes.json()).entries as LibraryEntryDto[]) ?? []);
    if (trailRes.ok) setTrails(((await trailRes.json()).trails as TrailSummary[]) ?? []);
    if (dnaRes.ok) setDna((await dnaRes.json()) as CulturalDnaReport);
  }, []);

  useEffect(() => {
    async function boot() {
      try {
        const res = await fetch(`${getApiBaseUrl()}/v1/auth/me`, { credentials: "include" });
        if (res.ok) {
          setApiMode("live");
          const json = await res.json();
          setUser(json.user ?? null);
          if (json.user) await loadPersonalData();
        }
      } catch {
        setApiMode("preview");
      } finally {
        setChecking(false);
      }
    }
    void boot();
  }, [loadPersonalData]);

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus(null);
    const endpoint = authTab === "login" ? "/v1/auth/login" : "/v1/auth/register";
    try {
      const res = await fetch(`${getApiBaseUrl()}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(
          authTab === "login" ? { email, password } : { email, password, displayName },
        ),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setStatus(json?.message ?? "Authentication failed.");
        return;
      }
      setUser(json.user);
      setApiMode("live");
      setPassword("");
      await loadPersonalData();
    } catch {
      setStatus("Could not reach the Cultureverse API.");
    }
  }

  async function logout() {
    await fetch(`${getApiBaseUrl()}/v1/auth/logout`, {
      method: "POST",
      credentials: "include",
    }).catch(() => undefined);
    setUser(null);
    setLibrary([]);
    setTrails([]);
    setDna(null);
  }

  const savedItems = library.filter((l) => l.status === "SAVED");
  const consumedItems = library.filter((l) => l.status === "CONSUMED");

  return (
    <>
      <section className="pg-hero">
        <div className="pg-hero-top">
          <p className="cv-kicker cv-kicker--red">[ MY UNIVERSE / CULTURAL DNA ]</p>
          <DataSourceBadge mode={apiMode} />
        </div>
        <h1>
          MY <em>universe.</em>
        </h1>
        <p className="pg-lead">
          Tracks your Saved vs. Consumed archive, Rabbit Hole trails, and explicit Cultural DNA — never guessing affinity from casual clicks.
        </p>
      </section>

      <section className="pg-band pg-band--museum">
        {checking ? (
          <p className="pg-meta">Checking session…</p>
        ) : apiMode === "preview" ? (
          <div className="pg-banner">
            Accounts, saved libraries, trails, and Cultural DNA require the live NestJS API + PostgreSQL stack. Start Docker, run <code>pnpm db:push</code> &amp; <code>pnpm db:seed</code>, then run <code>pnpm dev:api</code>.
          </div>
        ) : !user ? (
          <div>
            <div className="pg-chips">
              <button
                type="button"
                className={`pg-chip ${authTab === "login" ? "is-active" : ""}`}
                onClick={() => setAuthTab("login")}
              >
                Sign in
              </button>
              <button
                type="button"
                className={`pg-chip ${authTab === "register" ? "is-active" : ""}`}
                onClick={() => setAuthTab("register")}
              >
                Create account
              </button>
            </div>
            <form className="pg-form" onSubmit={handleAuth}>
              {authTab === "register" && (
                <div className="pg-field">
                  <label htmlFor="auth-name">Display name</label>
                  <input id="auth-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required minLength={2} />
                </div>
              )}
              <div className="pg-field">
                <label htmlFor="auth-email">Email</label>
                <input id="auth-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div className="pg-field">
                <label htmlFor="auth-password">Password</label>
                <input id="auth-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={authTab === "register" ? 8 : 1} />
              </div>
              <button type="submit" className="btn-cv btn-cv--crimson">
                {authTab === "login" ? "Sign in ↗" : "Create account +"}
              </button>
              {status && <p className="pg-meta">{status}</p>}
            </form>
          </div>
        ) : (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--hairline-dark)", paddingBottom: "1rem", marginBottom: "1.5rem" }}>
              <div>
                <p className="cv-kicker">Curator</p>
                <h2 style={{ fontFamily: "var(--display)", fontSize: "2.2rem", margin: 0 }}>{user.displayName}</h2>
              </div>
              <button type="button" className="btn-cv btn-cv--ghost" onClick={logout}>
                Sign out
              </button>
            </div>
            {dna && (
              <>
                <div className="pg-banner pg-banner--ok">{dna.summaryNote}</div>
                <div className="pg-stats-row">
                  <div className="pg-stat"><strong>{dna.totals.saved}</strong><span>Saved</span></div>
                  <div className="pg-stat"><strong>{dna.totals.consumed}</strong><span>Consumed</span></div>
                  <div className="pg-stat"><strong>{dna.totals.trails}</strong><span>Trails</span></div>
                  <div className="pg-stat"><strong>{dna.totals.capsules}</strong><span>Capsules</span></div>
                </div>
                <div className="facet-grid" style={{ marginBottom: "2.5rem" }}>
                  <BreakdownBars title="Media Balance" items={dna.mediaBalance} />
                  <BreakdownBars title="Decades" items={dna.decades} />
                  <BreakdownBars title="Countries" items={dna.countries} />
                  <BreakdownBars title="Moods" items={dna.moods} />
                </div>
              </>
            )}
            <div className="facet-grid">
              <div className="facet-block">
                <h2>Saved ({savedItems.length})</h2>
                <div className="facet-list">
                  {savedItems.map((e) => (
                    <Link key={e.id} href={`/entity/${e.entity.slug}`}>
                      <span>{e.entity.title}</span>
                      <strong>{e.entity.year ?? "—"}</strong>
                    </Link>
                  ))}
                </div>
              </div>
              <div className="facet-block">
                <h2>Consumed ({consumedItems.length})</h2>
                <div className="facet-list">
                  {consumedItems.map((e) => (
                    <Link key={e.id} href={`/entity/${e.entity.slug}`}>
                      <span>{e.entity.title}</span>
                      <strong>{e.entity.year ?? "—"}</strong>
                    </Link>
                  ))}
                </div>
              </div>
              <div className="facet-block">
                <h2>Saved Trails ({trails.length})</h2>
                {trails.map((t) => (
                  <p key={t.id} className="pg-meta">
                    {t.title} — {t.steps.map((s) => s.entity.title).join(" → ")}
                  </p>
                ))}
              </div>
            </div>
          </>
        )}
      </section>
    </>
  );
}
