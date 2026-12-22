import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { CapsuleDetail, CapsuleSummary } from "@cultureverse/types";
import { slugifyText } from "../common/crypto";
import { ENTITY_SUMMARY_INCLUDE, toEntitySummary } from "../common/mappers";
import { PrismaService } from "../infra/prisma.service";

@Injectable()
export class CapsulesService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async list(viewerUserId?: string): Promise<CapsuleSummary[]> {
    const rows = await this.prisma.capsule.findMany({
      where: viewerUserId
        ? { OR: [{ isPublic: true }, { curatorId: viewerUserId }] }
        : { isPublic: true },
      include: {
        curator: { select: { id: true, displayName: true } },
        _count: { select: { items: true } },
      },
      orderBy: { updatedAt: "desc" },
    });

    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      description: row.description,
      coverText: row.coverText,
      accentTone: row.accentTone,
      isPublic: row.isPublic,
      curatorName: row.curator.displayName,
      curatorId: row.curator.id,
      itemCount: row._count.items,
      updatedAt: row.updatedAt.toISOString(),
    }));
  }

  async getBySlug(slug: string, viewerUserId?: string): Promise<CapsuleDetail> {
    const row = await this.prisma.capsule.findUnique({
      where: { slug },
      include: {
        curator: { select: { id: true, displayName: true } },
        items: {
          include: {
            entity: { include: ENTITY_SUMMARY_INCLUDE },
          },
          orderBy: { position: "asc" },
        },
      },
    });
    if (!row) {
      throw new NotFoundException(`Capsule "${slug}" was not found.`);
    }
    if (!row.isPublic && row.curatorId !== viewerUserId) {
      throw new ForbiddenException("This capsule is private.");
    }
    return {
      id: row.id,
      slug: row.slug,
      title: row.title,
      description: row.description,
      coverText: row.coverText,
      accentTone: row.accentTone,
      isPublic: row.isPublic,
      curatorName: row.curator.displayName,
      curatorId: row.curator.id,
      itemCount: row.items.length,
      updatedAt: row.updatedAt.toISOString(),
      items: row.items.map((item) => ({
        id: item.id,
        position: item.position,
        note: item.note,
        entity: toEntitySummary(item.entity),
      })),
    };
  }

  async create(
    userId: string,
    input: {
      title: string;
      description: string;
      coverText?: string;
      accentTone: "paper" | "acid" | "orange" | "pink" | "blue" | "violet";
      isPublic: boolean;
      items: { entityId: string; note?: string }[];
    },
  ): Promise<CapsuleDetail> {
    const baseSlug = slugifyText(input.title) || "capsule";
    const uniqueSlug = `${baseSlug}-${Date.now().toString(36).slice(-5)}`;
    const defaultCover = input.title
      .toUpperCase()
      .split(/\s+/)
      .slice(0, 3)
      .join(" / ")
      .slice(0, 32);

    const created = await this.prisma.capsule.create({
      data: {
        slug: uniqueSlug,
        curatorId: userId,
        title: input.title,
        description: input.description,
        coverText: input.coverText ?? defaultCover,
        accentTone: input.accentTone,
        isPublic: input.isPublic,
        items: {
          create: input.items.map((item, idx) => ({
            entityId: item.entityId,
            position: idx + 1,
            note: item.note ?? null,
          })),
        },
      },
    });
    return this.getBySlug(created.slug, userId);
  }

  async update(
    id: string,
    userId: string,
    input: {
      title?: string;
      description?: string;
      coverText?: string;
      accentTone?: "paper" | "acid" | "orange" | "pink" | "blue" | "violet";
      isPublic?: boolean;
      items?: { entityId: string; note?: string }[];
    },
  ): Promise<CapsuleDetail> {
    const existing = await this.prisma.capsule.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException("Capsule not found.");
    }
    if (existing.curatorId !== userId) {
      throw new ForbiddenException("Only the curator can edit this capsule.");
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (input.items !== undefined) {
        await tx.capsuleItem.deleteMany({ where: { capsuleId: id } });
        if (input.items.length > 0) {
          await tx.capsuleItem.createMany({
            data: input.items.map((item, idx) => ({
              capsuleId: id,
              entityId: item.entityId,
              position: idx + 1,
              note: item.note ?? null,
            })),
          });
        }
      }
      return tx.capsule.update({
        where: { id },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.coverText !== undefined ? { coverText: input.coverText } : {}),
          ...(input.accentTone !== undefined ? { accentTone: input.accentTone } : {}),
          ...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
        },
      });
    });

    return this.getBySlug(updated.slug, userId);
  }

  async remove(id: string, userId: string): Promise<{ ok: true }> {
    const existing = await this.prisma.capsule.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException("Capsule not found.");
    }
    if (existing.curatorId !== userId) {
      throw new ForbiddenException("Only the curator can delete this capsule.");
    }
    await this.prisma.capsule.delete({ where: { id } });
    return { ok: true };
  }
}
