import type { PrismaClient } from "@cultureverse/db";
import { upsertExternalEntity, upsertRelationship } from "../upsert";

const MB_BASE_URL = "https://musicbrainz.org/ws/2";

export class RatePacer {
  private lastCallAt = 0;

  constructor(private readonly minIntervalMs: number) {}

  async waitTurn(nowFn: () => number = () => Date.now()): Promise<number> {
    const now = nowFn();
    const waitMs = Math.max(0, this.lastCallAt + this.minIntervalMs - now);
    if (waitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
    this.lastCallAt = nowFn();
    return waitMs;
  }
}

interface MbReleaseGroup {
  id: string;
  title: string;
  "first-release-date"?: string;
  "primary-type"?: string;
  "artist-credit"?: { name: string; artist: { id: string; name: string } }[];
}

export class MusicBrainzAdapter {
  private readonly pacer: RatePacer;

  constructor(
    private readonly userAgent: string,
    minIntervalMs = 1100,
  ) {
    this.pacer = new RatePacer(Math.max(1000, minIntervalMs));
  }

  private async fetchJson<T>(path: string): Promise<T> {
    await this.pacer.waitTurn();
    const response = await fetch(`${MB_BASE_URL}${path}`, {
      headers: {
        "User-Agent": this.userAgent,
        Accept: "application/json",
      },
    });
    if (!response.ok) {
      throw new Error(`MusicBrainz request failed (${response.status}) for ${path}`);
    }
    return (await response.json()) as T;
  }

  async ingestReleaseGroup(prisma: PrismaClient, mbid: string) {
    const data = await this.fetchJson<MbReleaseGroup>(
      `/release-group/${encodeURIComponent(mbid)}?inc=artist-credits+releases&fmt=json`,
    );
    const year = data["first-release-date"]
      ? Number.parseInt(data["first-release-date"].slice(0, 4), 10)
      : null;
    const sourceUrl = `https://musicbrainz.org/release-group/${data.id}`;

    const albumEntityId = await upsertExternalEntity(prisma, {
      provider: "MUSICBRAINZ",
      externalId: `release-group:${data.id}`,
      sourceUrl,
      kind: "ALBUM",
      title: data.title,
      subtitle: [data["artist-credit"]?.[0]?.name, year].filter(Boolean).join(" · ") || null,
      year: Number.isFinite(year) ? year : null,
      accentTone: "acid",
      metadata: {
        mbid: data.id,
        primaryType: data["primary-type"] ?? null,
        attribution: "Music metadata sourced from MusicBrainz (CC0 / public database).",
      },
      rawPayload: data,
    });

    for (const credit of data["artist-credit"] ?? []) {
      const artistId = await upsertExternalEntity(prisma, {
        provider: "MUSICBRAINZ",
        externalId: `artist:${credit.artist.id}`,
        sourceUrl: `https://musicbrainz.org/artist/${credit.artist.id}`,
        kind: "ORGANIZATION",
        title: credit.artist.name,
        subtitle: "Recording Artist",
        accentTone: "blue",
      });

      await prisma.credit.upsert({
        where: {
          mediaEntityId_personEntityId_role: {
            mediaEntityId: albumEntityId,
            personEntityId: artistId,
            role: "Primary Artist",
          },
        },
        update: {},
        create: {
          mediaEntityId: albumEntityId,
          personEntityId: artistId,
          role: "Primary Artist",
        },
      });

      await upsertRelationship(prisma, {
        sourceEntityId: albumEntityId,
        targetEntityId: artistId,
        relationshipType: "PERFORMED_BY",
        isFactual: true,
        confidence: 1,
        provenance: "MUSICBRAINZ",
        explanation: "Primary artist credit sourced from MusicBrainz.",
        sourceUrl,
      });
    }

    return { entityId: albumEntityId, title: data.title };
  }

  async ingestArtist(prisma: PrismaClient, mbid: string) {
    const data = await this.fetchJson<{
      id: string;
      name: string;
      disambiguation?: string;
      area?: { name: string };
    }>(`/artist/${encodeURIComponent(mbid)}?fmt=json`);
    const sourceUrl = `https://musicbrainz.org/artist/${data.id}`;

    const entityId = await upsertExternalEntity(prisma, {
      provider: "MUSICBRAINZ",
      externalId: `artist:${data.id}`,
      sourceUrl,
      kind: "ORGANIZATION",
      title: data.name,
      subtitle: data.disambiguation ?? data.area?.name ?? "Artist",
      accentTone: "blue",
      rawPayload: data,
    });

    return { entityId, title: data.name };
  }
}
