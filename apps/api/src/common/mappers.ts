import type { EntitySummary } from "@cultureverse/types";
import type { Prisma } from "@cultureverse/db";

export const ENTITY_SUMMARY_INCLUDE = {
  entityCountries: {
    include: { country: true },
    orderBy: { isPrimary: "desc" as const },
  },
  entityGenres: {
    include: { genre: true },
  },
  entityMoods: {
    include: { mood: true },
    orderBy: { weight: "desc" as const },
  },
} satisfies Prisma.EntityInclude;

export type EntityWithSummaryRelations = Prisma.EntityGetPayload<{
  include: typeof ENTITY_SUMMARY_INCLUDE;
}>;

export function toEntitySummary(entity: EntityWithSummaryRelations): EntitySummary {
  const primaryCountry = entity.entityCountries[0]?.country ?? null;
  return {
    id: entity.id,
    slug: entity.slug,
    kind: entity.kind,
    title: entity.title,
    subtitle: entity.subtitle,
    summary: entity.summary,
    year: entity.year,
    decade: entity.decade,
    countryCode: primaryCountry?.code ?? null,
    countryName: primaryCountry?.name ?? null,
    artworkUrl: entity.artworkUrl,
    accentTone: entity.accentTone,
    provenance: entity.provenance,
    sourceUrl: entity.sourceUrl,
    genres: entity.entityGenres.map((item) => item.genre.name),
    moods: entity.entityMoods.map((item) => item.mood.label),
  };
}

export function formatRelationshipLabel(type: string): string {
  return type
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
