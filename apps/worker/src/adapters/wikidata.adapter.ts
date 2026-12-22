import type { Prisma, PrismaClient } from "@cultureverse/db";

const WIKIDATA_SPARQL_URL = "https://query.wikidata.org/sparql";

export function buildWikidataCacheKey(qid: string): string {
  return `wikidata:entity:${qid.toUpperCase()}`;
}

/**
 * Cached background-only Wikidata enrichment adapter.
 * Never call during live web page loads — always invoke from BullMQ worker jobs.
 */
export class WikidataAdapter {
  constructor(
    private readonly userAgent: string,
    private readonly cacheTtlDays = 30,
  ) {}

  async enrichByQid(prisma: PrismaClient, qid: string) {
    if (!/^Q\d+$/i.test(qid)) {
      throw new Error(`Invalid Wikidata QID "${qid}". Expected format like Q42.`);
    }

    const normalizedQid = qid.toUpperCase();
    const cacheKey = buildWikidataCacheKey(normalizedQid);
    const cached = await prisma.providerCache.findUnique({ where: { cacheKey } });
    if (cached && cached.expiresAt.getTime() > Date.now()) {
      return { cached: true, qid: normalizedQid, payload: cached.payload };
    }

    const sparql = `
      SELECT ?label ?description ?movementLabel ?countryLabel WHERE {
        BIND(wd:${normalizedQid} AS ?item)
        OPTIONAL { ?item rdfs:label ?label FILTER(LANG(?label) = "en") }
        OPTIONAL { ?item schema:description ?description FILTER(LANG(?description) = "en") }
        OPTIONAL { ?item wdt:P135 ?movement . ?movement rdfs:label ?movementLabel FILTER(LANG(?movementLabel) = "en") }
        OPTIONAL { ?item wdt:P495 ?country . ?country rdfs:label ?countryLabel FILTER(LANG(?countryLabel) = "en") }
      }
      LIMIT 5
    `;

    const response = await fetch(
      `${WIKIDATA_SPARQL_URL}?format=json&query=${encodeURIComponent(sparql)}`,
      {
        headers: {
          "User-Agent": this.userAgent,
          Accept: "application/sparql-results+json",
        },
      },
    );
    if (!response.ok) {
      throw new Error(`Wikidata query failed (${response.status}) for ${normalizedQid}`);
    }

    const payload = (await response.json()) as Prisma.InputJsonValue;
    const expiresAt = new Date(Date.now() + this.cacheTtlDays * 24 * 60 * 60 * 1000);

    await prisma.providerCache.upsert({
      where: { cacheKey },
      update: { payload, expiresAt },
      create: {
        provider: "WIKIDATA",
        cacheKey,
        payload,
        expiresAt,
      },
    });

    return { cached: false, qid: normalizedQid, payload };
  }
}
