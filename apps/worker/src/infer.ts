import type { PrismaClient } from "@cultureverse/db";
import { upsertRelationship } from "./upsert";

export interface InferenceCandidate {
  id: string;
  kind: string;
  title: string;
  year: number | null;
  genres: string[];
  moods: string[];
}

export function computeInferredEdges(items: InferenceCandidate[]) {
  const results: {
    sourceId: string;
    targetId: string;
    relationshipType: "SIMILAR_ATMOSPHERE" | "RELATED_MOOD";
    confidence: number;
    explanation: string;
  }[] = [];

  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i];
      const b = items[j];
      const sharedMoods = a.moods.filter((m) => b.moods.includes(m));
      const sharedGenres = a.genres.filter((g) => b.genres.includes(g));
      if (sharedMoods.length < 2) continue;

      const closeEra =
        a.year !== null && b.year !== null && Math.abs(a.year - b.year) <= 12;
      const confidence = Math.min(
        0.88,
        Number(
          (
            0.45 +
            sharedMoods.length * 0.1 +
            sharedGenres.length * 0.08 +
            (closeEra ? 0.07 : 0)
          ).toFixed(2),
        ),
      );
      if (confidence < 0.65) continue;

      results.push({
        sourceId: a.id,
        targetId: b.id,
        relationshipType: sharedGenres.length > 0 ? "SIMILAR_ATMOSPHERE" : "RELATED_MOOD",
        confidence,
        explanation: `Inferred bridge: shares ${sharedMoods.length} curated mood${sharedMoods.length === 1 ? "" : "s"} (${sharedMoods.slice(0, 2).join(", ")})${sharedGenres.length > 0 ? ` and genre thread (${sharedGenres[0]})` : ""}.`,
      });
    }
  }
  return results;
}

export async function runGraphInference(prisma: PrismaClient): Promise<{ created: number }> {
  const entities = await prisma.entity.findMany({
    where: { kind: { in: ["MOVIE", "TV_SHOW", "ALBUM"] } },
    include: {
      entityGenres: { include: { genre: true } },
      entityMoods: { include: { mood: true } },
    },
  });

  const candidates: InferenceCandidate[] = entities.map((e) => ({
    id: e.id,
    kind: e.kind,
    title: e.title,
    year: e.year,
    genres: e.entityGenres.map((g) => g.genre.name),
    moods: e.entityMoods.map((m) => m.mood.label),
  }));

  const edges = computeInferredEdges(candidates);
  for (const edge of edges) {
    await upsertRelationship(prisma, {
      sourceEntityId: edge.sourceId,
      targetEntityId: edge.targetId,
      relationshipType: edge.relationshipType,
      isFactual: false,
      confidence: edge.confidence,
      provenance: "INFERRED_RULE",
      explanation: edge.explanation,
    });
  }
  return { created: edges.length };
}
