import { createHash } from "node:crypto";
import type { PrismaClient } from "@cultureverse/db";
import type { AccentTone, EntityKind, ProvenanceSource, RelationshipType } from "@cultureverse/types";

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
}

export function hashPayload(payload: unknown): string {
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

export interface UpsertEntityInput {
  provider: ProvenanceSource;
  externalId: string;
  sourceUrl: string;
  kind: EntityKind;
  title: string;
  subtitle?: string | null;
  summary?: string | null;
  year?: number | null;
  runtimeMinutes?: number | null;
  artworkUrl?: string | null;
  accentTone?: AccentTone;
  metadata?: Record<string, unknown>;
  rawPayload?: unknown;
}

export async function upsertExternalEntity(
  prisma: PrismaClient,
  input: UpsertEntityInput,
): Promise<string> {
  const existingLink = await prisma.mediaExternalId.findUnique({
    where: {
      provider_externalId: {
        provider: input.provider,
        externalId: input.externalId,
      },
    },
  });

  const decade = input.year ? Math.floor(input.year / 10) * 10 : null;
  const rawHash = input.rawPayload ? hashPayload(input.rawPayload) : null;

  if (existingLink) {
    await prisma.entity.update({
      where: { id: existingLink.entityId },
      data: {
        title: input.title,
        subtitle: input.subtitle ?? undefined,
        summary: input.summary ?? undefined,
        year: input.year ?? undefined,
        decade: decade ?? undefined,
        runtimeMinutes: input.runtimeMinutes ?? undefined,
        artworkUrl: input.artworkUrl ?? undefined,
        sourceUrl: input.sourceUrl,
        metadata: (input.metadata ?? undefined) as object | undefined,
      },
    });
    await prisma.mediaExternalId.update({
      where: { id: existingLink.id },
      data: { sourceUrl: input.sourceUrl, rawHash },
    });
    return existingLink.entityId;
  }

  const baseSlug = slugify(input.title) || "entity";
  const slugCandidate = input.year ? `${baseSlug}-${input.year}` : baseSlug;
  const existingBySlug = await prisma.entity.findUnique({ where: { slug: slugCandidate } });
  const finalSlug = existingBySlug
    ? `${slugCandidate}-${input.externalId.slice(0, 6).toLowerCase()}`
    : slugCandidate;

  const created = await prisma.entity.create({
    data: {
      slug: finalSlug,
      kind: input.kind,
      title: input.title,
      subtitle: input.subtitle ?? null,
      summary: input.summary ?? null,
      year: input.year ?? null,
      decade,
      runtimeMinutes: input.runtimeMinutes ?? null,
      artworkUrl: input.artworkUrl ?? null,
      accentTone: input.accentTone ?? "paper",
      provenance: input.provider,
      sourceUrl: input.sourceUrl,
      metadata: (input.metadata ?? {}) as object,
      externalIds: {
        create: {
          provider: input.provider,
          externalId: input.externalId,
          sourceUrl: input.sourceUrl,
          rawHash,
        },
      },
    },
  });

  return created.id;
}

export async function upsertRelationship(
  prisma: PrismaClient,
  input: {
    sourceEntityId: string;
    targetEntityId: string;
    relationshipType: RelationshipType;
    isFactual: boolean;
    confidence: number;
    provenance: ProvenanceSource;
    explanation: string;
    sourceUrl?: string;
  },
) {
  if (input.sourceEntityId === input.targetEntityId) return;
  await prisma.relationship.upsert({
    where: {
      sourceEntityId_targetEntityId_relationshipType: {
        sourceEntityId: input.sourceEntityId,
        targetEntityId: input.targetEntityId,
        relationshipType: input.relationshipType,
      },
    },
    update: {
      isFactual: input.isFactual,
      confidence: input.confidence,
      provenance: input.provenance,
      explanation: input.explanation,
      sourceUrl: input.sourceUrl ?? null,
    },
    create: {
      sourceEntityId: input.sourceEntityId,
      targetEntityId: input.targetEntityId,
      relationshipType: input.relationshipType,
      isFactual: input.isFactual,
      confidence: input.confidence,
      provenance: input.provenance,
      explanation: input.explanation,
      sourceUrl: input.sourceUrl ?? null,
    },
  });
}
