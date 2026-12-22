import {
  ACCENT_TONES,
  ACTIVITY_TYPES,
  ENTITY_KINDS,
  LIBRARY_STATUSES,
  PROVENANCE_SOURCES,
  RELATIONSHIP_TYPES,
} from "@cultureverse/types";
import { z } from "zod";

export { z };

export const apiEnvSchema = z.object({
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1).default("redis://localhost:6379"),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  WEB_ORIGIN: z.string().default("http://localhost:3000"),
  SESSION_SECRET: z.string().min(16).default("local-dev-session-secret-change-me"),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  ADMIN_API_KEY: z.string().optional(),
  GRAPH_CACHE_TTL_SECONDS: z.coerce.number().int().min(10).max(86400).default(300),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().min(10).default(120),
});

export const workerEnvSchema = z.object({
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1).default("redis://localhost:6379"),
  TMDB_API_READ_ACCESS_TOKEN: z.string().optional(),
  TMDB_IMAGE_BASE_URL: z.string().url().default("https://image.tmdb.org/t/p"),
  MUSICBRAINZ_USER_AGENT: z
    .string()
    .min(5)
    .default("Cultureverse/0.1.0 (https://cultureverse.local; dev@cultureverse.local)"),
  MUSICBRAINZ_MIN_INTERVAL_MS: z.coerce.number().int().min(1000).default(1100),
  WIKIDATA_USER_AGENT: z
    .string()
    .min(5)
    .default("Cultureverse/0.1.0 (https://cultureverse.local; dev@cultureverse.local)"),
  WIKIDATA_CACHE_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
});

export const searchQuerySchema = z.object({
  q: z.string().trim().max(120).optional().default(""),
  kind: z.enum(ENTITY_KINDS).optional(),
  decade: z.coerce.number().int().min(1900).max(2090).optional(),
  country: z.string().trim().max(64).optional(),
  mood: z.string().trim().max(64).optional(),
  genre: z.string().trim().max(64).optional(),
  movement: z.string().trim().max(64).optional(),
  cursor: z.string().trim().max(128).optional(),
  limit: z.coerce.number().int().min(1).max(40).default(18),
});
export type SearchQueryInput = z.infer<typeof searchQuerySchema>;

export const graphQuerySchema = z.object({
  depth: z.coerce.number().int().min(1).max(3).default(2),
  limit: z.coerce.number().int().min(4).max(60).default(28),
  minConfidence: z.coerce.number().min(0).max(1).default(0),
  factMode: z.enum(["all", "factual", "inferred"]).default("all"),
  types: z
    .string()
    .optional()
    .transform((raw) => {
      if (!raw) return undefined;
      const validSet = new Set<string>(RELATIONSHIP_TYPES);
      const parsed = raw
        .split(",")
        .map((item) => item.trim().toUpperCase())
        .filter((item): item is (typeof RELATIONSHIP_TYPES)[number] => validSet.has(item));
      return parsed.length > 0 ? parsed : undefined;
    }),
});
export type GraphQueryInput = z.infer<typeof graphQuerySchema>;

export const afterhoursQuerySchema = z.object({
  decade: z.coerce.number().int().min(1900).max(2090).optional(),
  country: z.string().trim().max(64).optional(),
  kind: z.enum(ENTITY_KINDS).optional(),
  limit: z.coerce.number().int().min(1).max(24).default(12),
});

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(160),
  password: z.string().min(8).max(128),
  displayName: z.string().trim().min(2).max(60),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(160),
  password: z.string().min(1).max(128),
});

export const upsertLibrarySchema = z.object({
  entityId: z.string().min(1),
  status: z.enum(LIBRARY_STATUSES),
  note: z.string().trim().max(500).optional(),
});

export const recordActivitySchema = z.object({
  entityId: z.string().min(1).optional(),
  activityType: z.enum(ACTIVITY_TYPES),
  metadata: z.record(z.unknown()).optional(),
});

export const createCapsuleSchema = z.object({
  title: z.string().trim().min(3).max(90),
  description: z.string().trim().min(8).max(400),
  coverText: z.string().trim().min(2).max(32).optional(),
  accentTone: z.enum(ACCENT_TONES).default("acid"),
  isPublic: z.boolean().default(true),
  items: z
    .array(
      z.object({
        entityId: z.string().min(1),
        note: z.string().trim().max(280).optional(),
      }),
    )
    .max(50)
    .default([]),
});

export const updateCapsuleSchema = z.object({
  title: z.string().trim().min(3).max(90).optional(),
  description: z.string().trim().min(8).max(400).optional(),
  coverText: z.string().trim().min(2).max(32).optional(),
  accentTone: z.enum(ACCENT_TONES).optional(),
  isPublic: z.boolean().optional(),
  items: z
    .array(
      z.object({
        entityId: z.string().min(1),
        note: z.string().trim().max(280).optional(),
      }),
    )
    .max(50)
    .optional(),
});

export const createTrailSchema = z.object({
  title: z.string().trim().min(3).max(100),
  description: z.string().trim().max(400).optional(),
  isPublic: z.boolean().default(false),
  steps: z
    .array(
      z.object({
        entityId: z.string().min(1),
        note: z.string().trim().max(240).optional(),
        relationshipFromPrev: z.string().trim().max(64).optional(),
      }),
    )
    .min(2)
    .max(30),
});

export const enqueueIngestionSchema = z.object({
  provider: z.enum(PROVENANCE_SOURCES).refine(
    (p) => p === "TMDB" || p === "MUSICBRAINZ" || p === "WIKIDATA" || p === "INFERRED_RULE",
    { message: "Provider must be TMDB, MUSICBRAINZ, WIKIDATA, or INFERRED_RULE" },
  ),
  jobType: z.enum([
    "TMDB_MOVIE",
    "TMDB_TV",
    "MUSICBRAINZ_ARTIST",
    "MUSICBRAINZ_RELEASE_GROUP",
    "WIKIDATA_ENRICH",
    "INFER_GRAPH_EDGES",
  ]),
  targetExternalId: z.string().trim().min(1).max(120),
});
