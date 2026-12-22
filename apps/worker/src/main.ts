import "dotenv/config";
import { Worker } from "bullmq";
import { createPrismaClient } from "@cultureverse/db";
import { workerEnvSchema } from "@cultureverse/validation";
import { MusicBrainzAdapter } from "./adapters/musicbrainz.adapter";
import { TmdbAdapter } from "./adapters/tmdb.adapter";
import { WikidataAdapter } from "./adapters/wikidata.adapter";
import { runGraphInference } from "./infer";

export const INGESTION_QUEUE_NAME = "cultureverse-ingestion";

interface IngestionPayload {
  ingestionJobId: string;
  provider: string;
  jobType: string;
  targetExternalId: string;
}

async function startWorker() {
  const parsed = workerEnvSchema.safeParse({
    DATABASE_URL:
      process.env.DATABASE_URL ??
      "postgresql://cultureverse:cultureverse_dev@localhost:5432/cultureverse?schema=public",
    REDIS_URL: process.env.REDIS_URL,
    TMDB_API_READ_ACCESS_TOKEN: process.env.TMDB_API_READ_ACCESS_TOKEN,
    TMDB_IMAGE_BASE_URL: process.env.TMDB_IMAGE_BASE_URL,
    MUSICBRAINZ_USER_AGENT: process.env.MUSICBRAINZ_USER_AGENT,
    MUSICBRAINZ_MIN_INTERVAL_MS: process.env.MUSICBRAINZ_MIN_INTERVAL_MS,
    WIKIDATA_USER_AGENT: process.env.WIKIDATA_USER_AGENT,
    WIKIDATA_CACHE_TTL_DAYS: process.env.WIKIDATA_CACHE_TTL_DAYS,
  });

  if (!parsed.success) {
    throw new Error(`Invalid worker environment configuration: ${parsed.error.message}`);
  }

  const config = parsed.data;
  const prisma = createPrismaClient(config.DATABASE_URL);
  const tmdb = new TmdbAdapter(config.TMDB_API_READ_ACCESS_TOKEN, config.TMDB_IMAGE_BASE_URL);
  const musicbrainz = new MusicBrainzAdapter(
    config.MUSICBRAINZ_USER_AGENT,
    config.MUSICBRAINZ_MIN_INTERVAL_MS,
  );
  const wikidata = new WikidataAdapter(config.WIKIDATA_USER_AGENT, config.WIKIDATA_CACHE_TTL_DAYS);

  const worker = new Worker<IngestionPayload>(
    INGESTION_QUEUE_NAME,
    async (job) => {
      const { ingestionJobId, jobType, targetExternalId } = job.data;

      await prisma.ingestionJob.update({
        where: { id: ingestionJobId },
        data: { status: "RUNNING", attempts: job.attemptsMade + 1 },
      });

      try {
        let result: unknown;
        switch (jobType) {
          case "TMDB_MOVIE":
            result = await tmdb.ingestMedia(prisma, "movie", targetExternalId);
            break;
          case "TMDB_TV":
            result = await tmdb.ingestMedia(prisma, "tv", targetExternalId);
            break;
          case "MUSICBRAINZ_RELEASE_GROUP":
            result = await musicbrainz.ingestReleaseGroup(prisma, targetExternalId);
            break;
          case "MUSICBRAINZ_ARTIST":
            result = await musicbrainz.ingestArtist(prisma, targetExternalId);
            break;
          case "WIKIDATA_ENRICH":
            result = await wikidata.enrichByQid(prisma, targetExternalId);
            break;
          case "INFER_GRAPH_EDGES":
            result = await runGraphInference(prisma);
            break;
          default:
            throw new Error(`Unsupported ingestion job type: ${jobType}`);
        }

        await prisma.ingestionJob.update({
          where: { id: ingestionJobId },
          data: { status: "COMPLETED", completedAt: new Date(), errorMessage: null },
        });
        console.log(
          JSON.stringify({
            level: "info",
            event: "ingestion_job_completed",
            jobId: ingestionJobId,
            jobType,
            targetExternalId,
            result,
          }),
        );
        return result;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        await prisma.ingestionJob.update({
          where: { id: ingestionJobId },
          data: { status: "FAILED", errorMessage: message },
        });
        console.error(
          JSON.stringify({
            level: "error",
            event: "ingestion_job_failed",
            jobId: ingestionJobId,
            jobType,
            error: message,
          }),
        );
        throw error;
      }
    },
    {
      connection: { url: config.REDIS_URL },
      concurrency: 1,
      // Respect MusicBrainz ~1 req/sec global throttle safely
      limiter: { max: 1, duration: 1100 },
    },
  );

  worker.on("ready", () => {
    console.log(
      JSON.stringify({
        level: "info",
        event: "worker_started",
        queue: INGESTION_QUEUE_NAME,
      }),
    );
  });

  const shutdown = async () => {
    await worker.close();
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

startWorker().catch((error) => {
  console.error("Failed to start Cultureverse worker:", error);
  process.exitCode = 1;
});
