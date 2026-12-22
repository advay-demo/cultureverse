import { randomBytes } from "node:crypto";
import { createPrismaClient } from "../src";
import {
  SEED_CAPSULES,
  SEED_COUNTRIES,
  SEED_CREDITS,
  SEED_ENTITIES,
  SEED_GENRES,
  SEED_MOODS,
  SEED_RELATIONSHIPS,
} from "../src/seed-data";

const prisma = createPrismaClient();

async function main() {
  console.log("Seeding Cultureverse unified graph...");

  // 1. Countries
  const countryMap = new Map<string, string>();
  for (const country of SEED_COUNTRIES) {
    const saved = await prisma.country.upsert({
      where: { code: country.code },
      update: { name: country.name, region: country.region },
      create: country,
    });
    countryMap.set(country.code, saved.id);
  }

  // 2. Genres
  const genreMap = new Map<string, string>();
  for (const genre of SEED_GENRES) {
    const saved = await prisma.genre.upsert({
      where: { slug: genre.slug },
      update: { name: genre.name, description: genre.description },
      create: genre,
    });
    genreMap.set(genre.slug, saved.id);
  }

  // 3. Moods (curated Afterhours taxonomy)
  const moodMap = new Map<string, string>();
  for (const mood of SEED_MOODS) {
    const saved = await prisma.mood.upsert({
      where: { slug: mood.slug },
      update: {
        label: mood.label,
        prompt: mood.prompt,
        eyebrow: mood.eyebrow,
        description: mood.description,
        accentTone: mood.accentTone,
        artLabel: mood.artLabel,
        sortOrder: mood.sortOrder,
      },
      create: mood,
    });
    moodMap.set(mood.slug, saved.id);
  }

  // 4. Unified entities
  const entityMap = new Map<string, string>();
  for (const entity of SEED_ENTITIES) {
    const decade = entity.year ? Math.floor(entity.year / 10) * 10 : null;
    const saved = await prisma.entity.upsert({
      where: { slug: entity.slug },
      update: {
        kind: entity.kind,
        title: entity.title,
        subtitle: entity.subtitle ?? null,
        summary: entity.summary,
        year: entity.year ?? null,
        decade,
        runtimeMinutes: entity.runtimeMinutes ?? null,
        accentTone: entity.accentTone,
        provenance: entity.provenance,
        metadata: (entity.metadata ?? {}) as object,
      },
      create: {
        slug: entity.slug,
        kind: entity.kind,
        title: entity.title,
        subtitle: entity.subtitle ?? null,
        summary: entity.summary,
        year: entity.year ?? null,
        decade,
        runtimeMinutes: entity.runtimeMinutes ?? null,
        accentTone: entity.accentTone,
        provenance: entity.provenance,
        metadata: (entity.metadata ?? {}) as object,
      },
    });
    entityMap.set(entity.slug, saved.id);

    // Countries
    if (entity.countryCodes) {
      for (let i = 0; i < entity.countryCodes.length; i++) {
        const countryId = countryMap.get(entity.countryCodes[i]);
        if (!countryId) continue;
        await prisma.entityCountry.upsert({
          where: { entityId_countryId: { entityId: saved.id, countryId } },
          update: { isPrimary: i === 0 },
          create: { entityId: saved.id, countryId, isPrimary: i === 0 },
        });
      }
    }

    // Genres
    if (entity.genreSlugs) {
      for (const genreSlug of entity.genreSlugs) {
        const genreId = genreMap.get(genreSlug);
        if (!genreId) continue;
        await prisma.entityGenre.upsert({
          where: { entityId_genreId: { entityId: saved.id, genreId } },
          update: {},
          create: { entityId: saved.id, genreId },
        });
      }
    }

    // Moods
    if (entity.moodSlugs) {
      for (let i = 0; i < entity.moodSlugs.length; i++) {
        const moodId = moodMap.get(entity.moodSlugs[i]);
        if (!moodId) continue;
        const weight = Math.max(0.5, 1.0 - i * 0.15);
        await prisma.entityMood.upsert({
          where: { entityId_moodId: { entityId: saved.id, moodId } },
          update: { weight },
          create: { entityId: saved.id, moodId, weight, source: "EDITORIAL" },
        });
      }
    }
  }

  // 5. Credits
  for (const credit of SEED_CREDITS) {
    const mediaEntityId = entityMap.get(credit.mediaSlug);
    const personEntityId = entityMap.get(credit.personSlug);
    if (!mediaEntityId || !personEntityId) continue;
    await prisma.credit.upsert({
      where: {
        mediaEntityId_personEntityId_role: {
          mediaEntityId,
          personEntityId,
          role: credit.role,
        },
      },
      update: { billingOrder: credit.billingOrder ?? null },
      create: {
        mediaEntityId,
        personEntityId,
        role: credit.role,
        billingOrder: credit.billingOrder ?? null,
      },
    });
  }

  // 6. Graph relationships (factual + explicitly labeled inferred)
  for (const rel of SEED_RELATIONSHIPS) {
    const sourceEntityId = entityMap.get(rel.sourceSlug);
    const targetEntityId = entityMap.get(rel.targetSlug);
    if (!sourceEntityId || !targetEntityId) continue;
    await prisma.relationship.upsert({
      where: {
        sourceEntityId_targetEntityId_relationshipType: {
          sourceEntityId,
          targetEntityId,
          relationshipType: rel.relationshipType,
        },
      },
      update: {
        isFactual: rel.isFactual,
        confidence: rel.confidence,
        provenance: rel.provenance,
        explanation: rel.explanation,
      },
      create: {
        sourceEntityId,
        targetEntityId,
        relationshipType: rel.relationshipType,
        isFactual: rel.isFactual,
        confidence: rel.confidence,
        provenance: rel.provenance,
        explanation: rel.explanation,
      },
    });
  }

  // 7. Public editorial curator (non-loginable random password hash)
  const curatorEmail = "editorial@cultureverse.local";
  const unusableHash = `disabled:${randomBytes(32).toString("hex")}`;
  const curator = await prisma.user.upsert({
    where: { email: curatorEmail },
    update: { displayName: "Cultureverse Editorial" },
    create: {
      email: curatorEmail,
      displayName: "Cultureverse Editorial",
      passwordHash: unusableHash,
      role: "USER",
    },
  });

  // 8. Culture Capsules
  for (const cap of SEED_CAPSULES) {
    const savedCap = await prisma.capsule.upsert({
      where: { slug: cap.slug },
      update: {
        title: cap.title,
        description: cap.description,
        coverText: cap.coverText,
        accentTone: cap.accentTone,
        isPublic: true,
      },
      create: {
        slug: cap.slug,
        curatorId: curator.id,
        title: cap.title,
        description: cap.description,
        coverText: cap.coverText,
        accentTone: cap.accentTone,
        isPublic: true,
      },
    });

    for (let i = 0; i < cap.items.length; i++) {
      const entityId = entityMap.get(cap.items[i].slug);
      if (!entityId) continue;
      await prisma.capsuleItem.upsert({
        where: { capsuleId_entityId: { capsuleId: savedCap.id, entityId } },
        update: { position: i + 1, note: cap.items[i].note },
        create: {
          capsuleId: savedCap.id,
          entityId,
          position: i + 1,
          note: cap.items[i].note,
        },
      });
    }
  }

  console.log(
    `Seed complete: ${SEED_ENTITIES.length} entities, ${SEED_RELATIONSHIPS.length} relationships, ${SEED_MOODS.length} moods, ${SEED_CAPSULES.length} capsules.`,
  );
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
