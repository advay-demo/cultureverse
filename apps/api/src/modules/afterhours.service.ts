import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type {
  AfterhoursMoodSummary,
  AfterhoursRankedItem,
  AfterhoursResponse,
  EntityKind,
  EntitySummary,
  ScoreComponent,
} from "@cultureverse/types";
import { ENTITY_SUMMARY_INCLUDE, toEntitySummary } from "../common/mappers";
import { PrismaService } from "../infra/prisma.service";

export interface AfterhoursCandidateInput {
  entity: EntitySummary;
  moodWeight: number;
  connectionCount: number;
  cohortGenres: Set<string>;
  cohortCountries: Set<string>;
  requestedDecade?: number;
  requestedCountry?: string;
  userPreferredGenres: Set<string>;
  userPreferredCountries: Set<string>;
  userPreferredMoods: Set<string>;
}

/**
 * Pure, explainable weighted ranking engine for Afterhours discovery.
 * Every point in the total score maps directly to a visible breakdown factor.
 */
export function scoreAfterhoursCandidate(input: AfterhoursCandidateInput): AfterhoursRankedItem {
  const breakdown: ScoreComponent[] = [];
  const reasons: string[] = [];

  // 1. Mood match (max 40)
  const moodPoints = Math.round(Math.min(1, Math.max(0, input.moodWeight)) * 40);
  breakdown.push({
    factor: "mood",
    label: "Mood alignment",
    points: moodPoints,
    maxPoints: 40,
    detail:
      moodPoints >= 35
        ? "Core editorial match for this atmosphere."
        : moodPoints > 0
          ? "Secondary mood tag for this atmosphere."
          : "No direct mood tag; surfaced by neighboring signals.",
  });
  if (moodPoints > 0) {
    reasons.push(
      moodPoints >= 35 ? "Core pick for this mood" : "Shares this mood's emotional register",
    );
  }

  // 2. Genre affinity within the mood cohort (max 15)
  const matchingGenres = input.entity.genres.filter((g) => input.cohortGenres.has(g));
  const genrePoints = matchingGenres.length >= 2 ? 15 : matchingGenres.length * 8;
  breakdown.push({
    factor: "genre",
    label: "Genre weave",
    points: genrePoints,
    maxPoints: 15,
    detail:
      matchingGenres.length > 0
        ? `Shares genre threads: ${matchingGenres.slice(0, 2).join(", ")}.`
        : "Brings an outside genre contrast.",
  });
  if (matchingGenres.length > 0) {
    reasons.push(`Genre weave: ${matchingGenres.slice(0, 2).join(" & ")}`);
  }

  // 3. Era signal (max 12)
  let eraPoints = 0;
  let eraDetail = "Timeless / undated creator or movement.";
  if (input.requestedDecade && input.entity.decade === input.requestedDecade) {
    eraPoints = 12;
    eraDetail = `Matches your ${input.requestedDecade}s filter.`;
    reasons.push(`From the ${input.requestedDecade}s`);
  } else if (input.entity.decade && input.entity.decade >= 1980 && input.entity.decade <= 2019) {
    eraPoints = 9;
    eraDetail = `From the ${input.entity.decade}s cultural wave.`;
  } else if (input.entity.decade) {
    eraPoints = 7;
    eraDetail = `Archival ${input.entity.decade}s work.`;
  }
  breakdown.push({
    factor: "era",
    label: "Era context",
    points: eraPoints,
    maxPoints: 12,
    detail: eraDetail,
  });

  // 4. Country / place coherence (max 10)
  let countryPoints = 0;
  let countryDetail = "No primary country tag.";
  if (
    input.requestedCountry &&
    (input.entity.countryCode?.toLowerCase() === input.requestedCountry.toLowerCase() ||
      input.entity.countryName?.toLowerCase().includes(input.requestedCountry.toLowerCase()))
  ) {
    countryPoints = 10;
    countryDetail = `Matches place filter (${input.entity.countryName}).`;
    reasons.push(`Set or produced in ${input.entity.countryName}`);
  } else if (input.entity.countryCode && input.cohortCountries.has(input.entity.countryCode)) {
    countryPoints = 7;
    countryDetail = `Part of the mood's ${input.entity.countryName} cluster.`;
  }
  breakdown.push({
    factor: "country",
    label: "Place resonance",
    points: countryPoints,
    maxPoints: 10,
    detail: countryDetail,
  });

  // 5. Graph proximity / connectivity (max 13)
  const graphPoints = Math.min(13, Math.round(input.connectionCount * 2.6));
  breakdown.push({
    factor: "graph",
    label: "Graph proximity",
    points: graphPoints,
    maxPoints: 13,
    detail: `Connected to ${input.connectionCount} linked nodes in the Rabbit Hole.`,
  });
  if (input.connectionCount >= 4) {
    reasons.push(`High-density bridge (${input.connectionCount} connections)`);
  }

  // 6. Explicit user library preferences (max 10) — ONLY from saved/consumed entries
  let prefPoints = 0;
  const prefNotes: string[] = [];
  if (input.entity.genres.some((g) => input.userPreferredGenres.has(g))) {
    prefPoints += 5;
    prefNotes.push("saved genre");
  }
  if (input.entity.countryCode && input.userPreferredCountries.has(input.entity.countryCode)) {
    prefPoints += 3;
    prefNotes.push("saved country");
  }
  if (input.entity.moods.some((m) => input.userPreferredMoods.has(m))) {
    prefPoints += 2;
    prefNotes.push("saved mood");
  }
  prefPoints = Math.min(10, prefPoints);
  breakdown.push({
    factor: "preference",
    label: "Your library signal",
    points: prefPoints,
    maxPoints: 10,
    detail:
      prefPoints > 0
        ? `Reflects explicit library activity (${prefNotes.join(", ")}).`
        : "No explicit library match applied.",
  });
  if (prefPoints > 0) {
    reasons.push(`Matches your saved ${prefNotes[0]}`);
  }

  const score = breakdown.reduce((sum, item) => sum + item.points, 0);
  return {
    entity: input.entity,
    score,
    breakdown,
    reasons: reasons.slice(0, 3),
  };
}

@Injectable()
export class AfterhoursService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async listMoods(): Promise<AfterhoursMoodSummary[]> {
    const moods = await this.prisma.mood.findMany({
      include: { _count: { select: { entities: true } } },
      orderBy: { sortOrder: "asc" },
    });
    return moods.map((m) => ({
      slug: m.slug,
      label: m.label,
      prompt: m.prompt,
      eyebrow: m.eyebrow,
      description: m.description,
      accentTone: m.accentTone,
      artLabel: m.artLabel,
      entityCount: m._count.entities,
    }));
  }

  async discoverByMood(params: {
    moodSlug: string;
    decade?: number;
    country?: string;
    kind?: EntityKind;
    limit: number;
    userId?: string;
  }): Promise<AfterhoursResponse> {
    const start = performance.now();
    const mood = await this.prisma.mood.findUnique({
      where: { slug: params.moodSlug },
      include: { _count: { select: { entities: true } } },
    });
    if (!mood) {
      throw new NotFoundException(`Afterhours mood "${params.moodSlug}" was not found.`);
    }

    const moodLinks = await this.prisma.entityMood.findMany({
      where: { moodId: mood.id },
      include: {
        entity: {
          include: {
            ...ENTITY_SUMMARY_INCLUDE,
            _count: { select: { outgoingEdges: true, incomingEdges: true } },
          },
        },
      },
      orderBy: { weight: "desc" },
    });

    const filteredLinks = moodLinks.filter((link) => {
      if (params.kind && link.entity.kind !== params.kind) return false;
      if (params.decade && link.entity.decade !== params.decade) return false;
      if (params.country) {
        const needle = params.country.toLowerCase();
        const matches = link.entity.entityCountries.some(
          (c) =>
            c.country.code.toLowerCase() === needle ||
            c.country.name.toLowerCase().includes(needle),
        );
        if (!matches) return false;
      }
      return true;
    });

    // Cohort frequency for explainable genre/country affinity
    const genreCounts = new Map<string, number>();
    const countryCounts = new Map<string, number>();
    for (const link of moodLinks) {
      for (const eg of link.entity.entityGenres) {
        genreCounts.set(eg.genre.name, (genreCounts.get(eg.genre.name) ?? 0) + 1);
      }
      for (const ec of link.entity.entityCountries) {
        countryCounts.set(ec.country.code, (countryCounts.get(ec.country.code) ?? 0) + 1);
      }
    }
    const cohortGenres = new Set(
      [...genreCounts.entries()].filter(([, count]) => count >= 2).map(([name]) => name),
    );
    const cohortCountries = new Set(
      [...countryCounts.entries()].filter(([, count]) => count >= 2).map(([code]) => code),
    );

    // Optional explicit preferences strictly from signed-in user's SAVED/CONSUMED library
    const userPreferredGenres = new Set<string>();
    const userPreferredCountries = new Set<string>();
    const userPreferredMoods = new Set<string>();
    let personalized = false;

    if (params.userId) {
      const library = await this.prisma.userLibrary.findMany({
        where: { userId: params.userId },
        include: { entity: { include: ENTITY_SUMMARY_INCLUDE } },
        take: 40,
      });
      if (library.length > 0) {
        personalized = true;
        for (const item of library) {
          for (const eg of item.entity.entityGenres) userPreferredGenres.add(eg.genre.name);
          for (const ec of item.entity.entityCountries) userPreferredCountries.add(ec.country.code);
          for (const em of item.entity.entityMoods) userPreferredMoods.add(em.mood.label);
        }
      }
    }

    const ranked = filteredLinks
      .map((link) =>
        scoreAfterhoursCandidate({
          entity: toEntitySummary(link.entity),
          moodWeight: link.weight,
          connectionCount:
            link.entity._count.outgoingEdges + link.entity._count.incomingEdges,
          cohortGenres,
          cohortCountries,
          requestedDecade: params.decade,
          requestedCountry: params.country,
          userPreferredGenres,
          userPreferredCountries,
          userPreferredMoods,
        }),
      )
      .sort((a, b) => b.score - a.score)
      .slice(0, params.limit);

    return {
      mood: {
        slug: mood.slug,
        label: mood.label,
        prompt: mood.prompt,
        eyebrow: mood.eyebrow,
        description: mood.description,
        accentTone: mood.accentTone,
        artLabel: mood.artLabel,
        entityCount: mood._count.entities,
      },
      items: ranked,
      personalized,
      tookMs: Number((performance.now() - start).toFixed(2)),
    };
  }
}
