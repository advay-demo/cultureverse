import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { EntityDetail, RelatedConnection } from "@cultureverse/types";
import { ENTITY_SUMMARY_INCLUDE, toEntitySummary } from "../common/mappers";
import { PrismaService } from "../infra/prisma.service";

@Injectable()
export class EntitiesService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async getBySlug(slug: string): Promise<EntityDetail> {
    const entity = await this.prisma.entity.findUnique({
      where: { slug },
      include: {
        ...ENTITY_SUMMARY_INCLUDE,
        externalIds: {
          orderBy: { updatedAt: "desc" },
        },
        mediaCredits: {
          include: {
            personEntity: {
              select: { id: true, slug: true, title: true, kind: true, accentTone: true },
            },
          },
          orderBy: [{ billingOrder: "asc" }, { role: "asc" }],
        },
        personCredits: {
          include: {
            mediaEntity: {
              select: { id: true, slug: true, title: true, kind: true, accentTone: true },
            },
          },
          orderBy: [{ billingOrder: "asc" }, { role: "asc" }],
        },
        outgoingEdges: {
          include: {
            targetEntity: {
              include: ENTITY_SUMMARY_INCLUDE,
            },
          },
          orderBy: [{ isFactual: "desc" }, { confidence: "desc" }],
        },
        incomingEdges: {
          include: {
            sourceEntity: {
              include: ENTITY_SUMMARY_INCLUDE,
            },
          },
          orderBy: [{ isFactual: "desc" }, { confidence: "desc" }],
        },
      },
    });

    if (!entity) {
      throw new NotFoundException(`Entity "${slug}" was not found.`);
    }

    const summary = toEntitySummary(entity);
    const credits =
      entity.mediaCredits.length > 0
        ? entity.mediaCredits.map((credit) => ({
            id: credit.id,
            role: credit.role,
            billingOrder: credit.billingOrder,
            characterName: credit.characterName,
            person: credit.personEntity,
          }))
        : entity.personCredits.map((credit) => ({
            id: credit.id,
            role: credit.role,
            billingOrder: credit.billingOrder,
            characterName: credit.characterName,
            person: credit.mediaEntity,
          }));

    const connections: RelatedConnection[] = [
      ...entity.outgoingEdges.map((edge) => ({
        relationshipId: edge.id,
        direction: "OUTGOING" as const,
        relationshipType: edge.relationshipType,
        isFactual: edge.isFactual,
        confidence: edge.confidence,
        provenance: edge.provenance,
        explanation: edge.explanation,
        entity: toEntitySummary(edge.targetEntity),
      })),
      ...entity.incomingEdges.map((edge) => ({
        relationshipId: edge.id,
        direction: "INCOMING" as const,
        relationshipType: edge.relationshipType,
        isFactual: edge.isFactual,
        confidence: edge.confidence,
        provenance: edge.provenance,
        explanation: edge.explanation,
        entity: toEntitySummary(edge.sourceEntity),
      })),
    ];

    return {
      ...summary,
      runtimeMinutes: entity.runtimeMinutes,
      metadata:
        entity.metadata && typeof entity.metadata === "object" && !Array.isArray(entity.metadata)
          ? (entity.metadata as Record<string, unknown>)
          : {},
      credits,
      externalIds: entity.externalIds.map((ext) => ({
        provider: ext.provider,
        externalId: ext.externalId,
        sourceUrl: ext.sourceUrl,
        updatedAt: ext.updatedAt.toISOString(),
      })),
      connections,
      updatedAt: entity.updatedAt.toISOString(),
    };
  }
}
