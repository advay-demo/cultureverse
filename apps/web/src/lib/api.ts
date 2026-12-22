import type {
  AfterhoursMoodSummary,
  AfterhoursResponse,
  ArchiveResponse,
  CapsuleDetail,
  CapsuleSummary,
  EntityDetail,
  GraphResponse,
  SearchResponse,
} from "@cultureverse/types";
import {
  previewAfterhours,
  previewArchive,
  previewCapsuleDetail,
  previewCapsules,
  previewEntityDetail,
  previewGraph,
  previewMoods,
  previewSearch,
} from "./preview-data";

export function getApiBaseUrl(): string {
  if (typeof window === "undefined") {
    return process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
  }
  return process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
}

export type WithSourceMode<T> = { data: T; mode: "live" | "preview" };

async function fetchJson<T>(path: string, timeoutMs = 1500): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${getApiBaseUrl()}${path}`, {
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchServerArtwork(): Promise<Record<string, { artworkUrl: string | null; previewUrl: string | null }>> {
  if (typeof window === "undefined") {
    const { getHydratedSeedArtwork } = await import("./live-catalog");
    return getHydratedSeedArtwork();
  }
  const res = await fetch("/api/catalog/artwork").catch(() => null);
  if (!res || !res.ok) return {};
  const json = (await res.json().catch(() => ({}))) as {
    artwork?: Record<string, { artworkUrl: string | null; previewUrl: string | null }>;
  };
  return json.artwork ?? {};
}

export async function searchCatalog(params: {
  q?: string;
  kind?: string;
  decade?: number;
  country?: string;
  mood?: string;
  genre?: string;
  movement?: string;
  cursor?: string;
  limit?: number;
}): Promise<WithSourceMode<SearchResponse>> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") qs.set(k, String(v));
  }
  const live = await fetchJson<SearchResponse>(`/v1/search?${qs.toString()}`);
  const art = await fetchServerArtwork();
  if (live) {
    return {
      data: {
        ...live,
        items: live.items.map((item) => ({
          ...item,
          artworkUrl: item.artworkUrl ?? art[item.slug]?.artworkUrl ?? null,
        })),
      },
      mode: "live",
    };
  }
  const preview = previewSearch(params);
  return {
    data: {
      ...preview,
      items: preview.items.map((item) => ({
        ...item,
        artworkUrl: art[item.slug]?.artworkUrl ?? null,
      })),
    },
    mode: "preview",
  };
}

export async function fetchEntity(slug: string): Promise<WithSourceMode<EntityDetail | null>> {
  const [live, art] = await Promise.all([
    fetchJson<EntityDetail>(`/v1/entities/${encodeURIComponent(slug)}`),
    fetchServerArtwork(),
  ]);
  const enrich = (entity: EntityDetail | null): EntityDetail | null => {
    if (!entity) return null;
    return {
      ...entity,
      artworkUrl: entity.artworkUrl ?? art[entity.slug]?.artworkUrl ?? null,
      metadata: {
        ...entity.metadata,
        ...(art[entity.slug]?.previewUrl ? { previewUrl: art[entity.slug].previewUrl } : {}),
      },
      connections: entity.connections.map((c) => ({
        ...c,
        entity: {
          ...c.entity,
          artworkUrl: c.entity.artworkUrl ?? art[c.entity.slug]?.artworkUrl ?? null,
        },
      })),
    };
  };
  if (live) return { data: enrich(live), mode: "live" };
  return { data: enrich(previewEntityDetail(slug)), mode: "preview" };
}

export async function fetchGraph(params: {
  slug: string;
  depth?: number;
  limit?: number;
  factMode?: "all" | "factual" | "inferred";
  minConfidence?: number;
  types?: string[];
}): Promise<WithSourceMode<GraphResponse | null>> {
  const qs = new URLSearchParams();
  if (params.depth) qs.set("depth", String(params.depth));
  if (params.limit) qs.set("limit", String(params.limit));
  if (params.factMode) qs.set("factMode", params.factMode);
  if (params.minConfidence !== undefined) qs.set("minConfidence", String(params.minConfidence));
  if (params.types?.length) qs.set("types", params.types.join(","));

  const [live, art] = await Promise.all([
    fetchJson<GraphResponse>(`/v1/graph/${encodeURIComponent(params.slug)}?${qs.toString()}`),
    fetchServerArtwork(),
  ]);
  const enrich = (g: GraphResponse | null): GraphResponse | null => {
    if (!g) return null;
    return {
      ...g,
      root: {
        ...g.root,
        artworkUrl: g.root.artworkUrl ?? art[g.root.slug]?.artworkUrl ?? null,
      },
      nodes: g.nodes.map((n) => ({
        ...n,
        artworkUrl: n.artworkUrl ?? art[n.slug]?.artworkUrl ?? null,
      })),
    };
  };
  if (live) return { data: enrich(live), mode: "live" };
  return { data: enrich(previewGraph(params)), mode: "preview" };
}

export async function fetchAfterhoursMoods(): Promise<WithSourceMode<AfterhoursMoodSummary[]>> {
  const live = await fetchJson<{ moods: AfterhoursMoodSummary[] }>("/v1/afterhours");
  if (live) return { data: live.moods, mode: "live" };
  return { data: previewMoods(), mode: "preview" };
}

export async function fetchAfterhoursDiscovery(
  moodSlug: string,
  filters?: { decade?: number; country?: string; kind?: string },
): Promise<WithSourceMode<AfterhoursResponse>> {
  const qs = new URLSearchParams();
  if (filters?.decade) qs.set("decade", String(filters.decade));
  if (filters?.country) qs.set("country", filters.country);
  if (filters?.kind) qs.set("kind", filters.kind);
  const [live, art] = await Promise.all([
    fetchJson<AfterhoursResponse>(`/v1/afterhours/${encodeURIComponent(moodSlug)}?${qs.toString()}`),
    fetchServerArtwork(),
  ]);
  const enrich = (r: AfterhoursResponse): AfterhoursResponse => ({
    ...r,
    items: r.items.map((item) => ({
      ...item,
      entity: {
        ...item.entity,
        artworkUrl: item.entity.artworkUrl ?? art[item.entity.slug]?.artworkUrl ?? null,
      },
    })),
  });
  if (live) return { data: enrich(live), mode: "live" };
  return { data: enrich(previewAfterhours(moodSlug)), mode: "preview" };
}

export async function fetchArchive(): Promise<WithSourceMode<ArchiveResponse>> {
  const live = await fetchJson<ArchiveResponse>("/v1/archive");
  if (live) return { data: live, mode: "live" };
  return { data: previewArchive(), mode: "preview" };
}

export async function fetchCapsules(): Promise<WithSourceMode<CapsuleSummary[]>> {
  const live = await fetchJson<{ capsules: CapsuleSummary[] }>("/v1/capsules");
  if (live) return { data: live.capsules, mode: "live" };
  return { data: previewCapsules(), mode: "preview" };
}

export async function fetchCapsule(slug: string): Promise<WithSourceMode<CapsuleDetail | null>> {
  const [live, art] = await Promise.all([
    fetchJson<CapsuleDetail>(`/v1/capsules/${encodeURIComponent(slug)}`),
    fetchServerArtwork(),
  ]);
  const enrich = (cap: CapsuleDetail | null): CapsuleDetail | null => {
    if (!cap) return null;
    return {
      ...cap,
      items: cap.items.map((item) => ({
        ...item,
        entity: {
          ...item.entity,
          artworkUrl: item.entity.artworkUrl ?? art[item.entity.slug]?.artworkUrl ?? null,
        },
      })),
    };
  };
  if (live) return { data: enrich(live), mode: "live" };
  return { data: enrich(previewCapsuleDetail(slug)), mode: "preview" };
}
