import type { PrismaClient } from "@cultureverse/db";
import { upsertExternalEntity, upsertRelationship } from "../upsert";

const TMDB_API_BASE = "https://api.themoviedb.org/3";

interface TmdbCrewMember {
  id: number;
  name: string;
  job: string;
  department: string;
}

interface TmdbMediaResponse {
  id: number;
  title?: string;
  name?: string;
  overview?: string;
  release_date?: string;
  first_air_date?: string;
  runtime?: number;
  poster_path?: string | null;
  genres?: { id: number; name: string }[];
  production_countries?: { iso_3166_1: string; name: string }[];
  credits?: {
    crew?: TmdbCrewMember[];
    cast?: { id: number; name: string; character?: string; order?: number }[];
  };
}

export class TmdbAdapter {
  constructor(
    private readonly readAccessToken: string | undefined,
    private readonly imageBaseUrl: string,
  ) {}

  buildImageUrl(posterPath: string | null | undefined, size = "w500"): string | null {
    if (!posterPath) return null;
    return `${this.imageBaseUrl.replace(/\/$/, "")}/${size}${posterPath}`;
  }

  async ingestMedia(prisma: PrismaClient, mediaType: "movie" | "tv", tmdbId: string) {
    if (!this.readAccessToken) {
      throw new Error(
        "TMDB_API_READ_ACCESS_TOKEN is not configured. Keep TMDB credentials strictly server-side.",
      );
    }

    const url = `${TMDB_API_BASE}/${mediaType}/${encodeURIComponent(tmdbId)}?append_to_response=credits`;
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.readAccessToken}`,
        Accept: "application/json",
      },
    });
    if (!response.ok) {
      throw new Error(`TMDB request failed (${response.status}) for ${mediaType}/${tmdbId}`);
    }

    const payload = (await response.json()) as TmdbMediaResponse;
    const title = payload.title ?? payload.name ?? `TMDB ${tmdbId}`;
    const rawDate = payload.release_date ?? payload.first_air_date;
    const year = rawDate ? Number.parseInt(rawDate.slice(0, 4), 10) : null;
    const sourceUrl = `https://www.themoviedb.org/${mediaType}/${payload.id}`;

    const mediaEntityId = await upsertExternalEntity(prisma, {
      provider: "TMDB",
      externalId: `${mediaType}:${payload.id}`,
      sourceUrl,
      kind: mediaType === "movie" ? "MOVIE" : "TV_SHOW",
      title,
      subtitle: year ? `${mediaType === "movie" ? "Film" : "Series"} · ${year}` : null,
      summary: payload.overview ?? null,
      year: Number.isFinite(year) ? year : null,
      runtimeMinutes: payload.runtime ?? null,
      artworkUrl: this.buildImageUrl(payload.poster_path),
      accentTone: mediaType === "movie" ? "orange" : "violet",
      metadata: {
        tmdbId: payload.id,
        attribution: "Data and artwork sourced from TMDB. Not endorsed or certified by TMDB.",
      },
      rawPayload: payload,
    });

    // Attach genres
    for (const genre of payload.genres ?? []) {
      const slug = genre.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      if (!slug) continue;
      const savedGenre = await prisma.genre.upsert({
        where: { slug },
        update: {},
        create: { slug, name: genre.name },
      });
      await prisma.entityGenre.upsert({
        where: { entityId_genreId: { entityId: mediaEntityId, genreId: savedGenre.id } },
        update: {},
        create: { entityId: mediaEntityId, genreId: savedGenre.id },
      });
    }

    // Attach key factual crew credits (Director, Composer, Cinematographer)
    const relevantCrew = (payload.credits?.crew ?? []).filter((member) =>
      ["Director", "Original Music Composer", "Director of Photography"].includes(member.job),
    );
    for (const member of relevantCrew.slice(0, 8)) {
      const personId = await upsertExternalEntity(prisma, {
        provider: "TMDB",
        externalId: `person:${member.id}`,
        sourceUrl: `https://www.themoviedb.org/person/${member.id}`,
        kind: "PERSON",
        title: member.name,
        subtitle: member.job,
        accentTone: "paper",
      });
      await prisma.credit.upsert({
        where: {
          mediaEntityId_personEntityId_role: {
            mediaEntityId,
            personEntityId: personId,
            role: member.job,
          },
        },
        update: {},
        create: { mediaEntityId, personEntityId: personId, role: member.job },
      });

      const relType =
        member.job === "Director"
          ? "DIRECTED_BY"
          : member.job === "Original Music Composer"
            ? "COMPOSED_BY"
            : "CINEMATOGRAPHY_BY";
      await upsertRelationship(prisma, {
        sourceEntityId: mediaEntityId,
        targetEntityId: personId,
        relationshipType: relType,
        isFactual: true,
        confidence: 1,
        provenance: "TMDB",
        explanation: `${member.job} credit reported by TMDB.`,
        sourceUrl,
      });
    }

    return { entityId: mediaEntityId, title };
  }
}
