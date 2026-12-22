import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@cultureverse/db";
import type {
  AccentTone,
  EntityKind,
  GraphEdge,
  GraphNode,
  GraphResponse,
  ProvenanceSource,
  RelationshipType,
} from "@cultureverse/types";
import type { GraphQueryInput } from "@cultureverse/validation";
import { loadApiConfig } from "../common/env";
import { formatRelationshipLabel } from "../common/mappers";
import { MetricsService } from "../common/metrics.service";
import { PrismaService } from "../infra/prisma.service";
import { RedisService } from "../infra/redis.service";

export interface RawTraversalEdge {
  edge_id: string;
  source_entity_id: string;
  target_entity_id: string;
  relationship_type: RelationshipType;
  is_factual: boolean;
  confidence: number;
  provenance: ProvenanceSource;
  explanation: string;
  depth: number;
}

export interface RawTraversalNode {
  id: string;
  slug: string;
  kind: EntityKind;
  title: string;
  subtitle: string | null;
  summary: string | null;
  year: number | null;
  artwork_url: string | null;
  accent_tone: AccentTone;
  provenance: ProvenanceSource;
}

export function assembleGraphResponse(params: {
  root: RawTraversalNode;
  traversalEdges: RawTraversalEdge[];
  nodesById: Map<string, RawTraversalNode>;
  depth: number;
  limit: number;
  cached: boolean;
  tookMs: number;
}): GraphResponse {
  const { root, traversalEdges, nodesById, depth, limit, cached, tookMs } = params;

  const nodeDepths = new Map<string, number>([[root.id, 0]]);
  // Deterministic priority: closer hops, factual before inferred, higher confidence first
  const sortedEdges = [...traversalEdges].sort((a, b) => {
    if (a.depth !== b.depth) return a.depth - b.depth;
    if (a.is_factual !== b.is_factual) return a.is_factual ? -1 : 1;
    return b.confidence - a.confidence;
  });

  const acceptedNodeIds = new Set<string>([root.id]);
  let truncated = false;

  for (const edge of sortedEdges) {
    const candidates = [edge.source_entity_id, edge.target_entity_id];
    for (const candidateId of candidates) {
      if (acceptedNodeIds.has(candidateId)) continue;
      if (!nodesById.has(candidateId)) continue;
      if (acceptedNodeIds.size >= limit) {
        truncated = true;
        continue;
      }
      acceptedNodeIds.add(candidateId);
      nodeDepths.set(candidateId, edge.depth);
    }
  }

  const seenEdgeIds = new Set<string>();
  const edges: GraphEdge[] = [];
  for (const edge of sortedEdges) {
    if (seenEdgeIds.has(edge.edge_id)) continue;
    if (!acceptedNodeIds.has(edge.source_entity_id) || !acceptedNodeIds.has(edge.target_entity_id)) {
      continue;
    }
    seenEdgeIds.add(edge.edge_id);
    edges.push({
      id: edge.edge_id,
      source: edge.source_entity_id,
      target: edge.target_entity_id,
      relationshipType: edge.relationship_type,
      label: formatRelationshipLabel(edge.relationship_type),
      isFactual: edge.is_factual,
      confidence: Number(edge.confidence.toFixed(2)),
      provenance: edge.provenance,
      explanation: edge.explanation,
    });
  }

  const toNode = (node: RawTraversalNode): GraphNode => ({
    id: node.id,
    slug: node.slug,
    kind: node.kind,
    title: node.title,
    subtitle: node.subtitle,
    summary: node.summary,
    year: node.year,
    artworkUrl: node.artwork_url,
    accentTone: node.accent_tone,
    depth: nodeDepths.get(node.id) ?? 0,
    isRoot: node.id === root.id,
    provenance: node.provenance,
  });

  const nodes = [...acceptedNodeIds]
    .map((id) => nodesById.get(id))
    .filter((node): node is RawTraversalNode => Boolean(node))
    .map(toNode)
    .sort((a, b) => (a.depth !== b.depth ? a.depth - b.depth : a.title.localeCompare(b.title)));

  return {
    root: toNode(root),
    nodes,
    edges,
    depth,
    truncated,
    cached,
    tookMs,
  };
}

@Injectable()
export class GraphService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(RedisService) private readonly redis: RedisService,
    @Inject(MetricsService) private readonly metrics: MetricsService,
  ) {}

  async traverse(slug: string, query: GraphQueryInput): Promise<GraphResponse> {
    const start = performance.now();
    const config = loadApiConfig();
    const cacheKey = `cv:graph:v1:${slug}:d${query.depth}:l${query.limit}:c${query.minConfidence}:f${query.factMode}:t${query.types?.join(",") ?? "all"}`;

    const cached = await this.redis.getJson<GraphResponse>(cacheKey);
    if (cached) {
      const tookMs = Number((performance.now() - start).toFixed(2));
      this.metrics.recordGraphLatency(tookMs, true);
      return { ...cached, cached: true, tookMs };
    }

    const rootEntity = await this.prisma.entity.findUnique({
      where: { slug },
      select: {
        id: true,
        slug: true,
        kind: true,
        title: true,
        subtitle: true,
        summary: true,
        year: true,
        artworkUrl: true,
        accentTone: true,
        provenance: true,
      },
    });
    if (!rootEntity) {
      throw new NotFoundException(`Entity "${slug}" was not found.`);
    }

    const rootNode: RawTraversalNode = {
      id: rootEntity.id,
      slug: rootEntity.slug,
      kind: rootEntity.kind,
      title: rootEntity.title,
      subtitle: rootEntity.subtitle,
      summary: rootEntity.summary,
      year: rootEntity.year,
      artwork_url: rootEntity.artworkUrl,
      accent_tone: rootEntity.accentTone,
      provenance: rootEntity.provenance,
    };

    const factClause =
      query.factMode === "factual"
        ? Prisma.sql`AND r.is_factual = true`
        : query.factMode === "inferred"
          ? Prisma.sql`AND r.is_factual = false`
          : Prisma.empty;

    const typesClause =
      query.types && query.types.length > 0
        ? Prisma.sql`AND r.relationship_type::text = ANY(${query.types})`
        : Prisma.empty;

    // Bounded undirected recursive CTE with cycle prevention & confidence threshold
    const rawEdges = await this.prisma.$queryRaw<RawTraversalEdge[]>`
      WITH RECURSIVE walk AS (
        SELECT
          r.id AS edge_id,
          r.source_entity_id,
          r.target_entity_id,
          r.relationship_type::text AS relationship_type,
          r.is_factual,
          r.confidence,
          r.provenance::text AS provenance,
          r.explanation,
          CASE
            WHEN r.source_entity_id = ${rootNode.id} THEN r.target_entity_id
            ELSE r.source_entity_id
          END AS next_id,
          1 AS depth,
          ARRAY[${rootNode.id}, CASE
            WHEN r.source_entity_id = ${rootNode.id} THEN r.target_entity_id
            ELSE r.source_entity_id
          END]::text[] AS path
        FROM relationships r
        WHERE (r.source_entity_id = ${rootNode.id} OR r.target_entity_id = ${rootNode.id})
          AND r.confidence >= ${query.minConfidence}
          ${factClause}
          ${typesClause}

        UNION ALL

        SELECT
          r.id AS edge_id,
          r.source_entity_id,
          r.target_entity_id,
          r.relationship_type::text AS relationship_type,
          r.is_factual,
          r.confidence,
          r.provenance::text AS provenance,
          r.explanation,
          CASE
            WHEN r.source_entity_id = w.next_id THEN r.target_entity_id
            ELSE r.source_entity_id
          END AS next_id,
          w.depth + 1 AS depth,
          w.path || CASE
            WHEN r.source_entity_id = w.next_id THEN r.target_entity_id
            ELSE r.source_entity_id
          END AS path
        FROM walk w
        INNER JOIN relationships r
          ON (r.source_entity_id = w.next_id OR r.target_entity_id = w.next_id)
        WHERE w.depth < ${query.depth}
          AND r.confidence >= ${query.minConfidence}
          AND NOT (
            CASE
              WHEN r.source_entity_id = w.next_id THEN r.target_entity_id
              ELSE r.source_entity_id
            END = ANY(w.path)
          )
          ${factClause}
          ${typesClause}
      )
      SELECT DISTINCT ON (edge_id)
        edge_id,
        source_entity_id,
        target_entity_id,
        relationship_type,
        is_factual,
        confidence,
        provenance,
        explanation,
        depth
      FROM walk
      ORDER BY edge_id, depth ASC
      LIMIT 250
    `;

    const nodeIds = new Set<string>([rootNode.id]);
    for (const edge of rawEdges) {
      nodeIds.add(edge.source_entity_id);
      nodeIds.add(edge.target_entity_id);
    }

    const dbNodes = await this.prisma.entity.findMany({
      where: { id: { in: [...nodeIds] } },
      select: {
        id: true,
        slug: true,
        kind: true,
        title: true,
        subtitle: true,
        summary: true,
        year: true,
        artworkUrl: true,
        accentTone: true,
        provenance: true,
      },
    });

    const nodesById = new Map<string, RawTraversalNode>();
    for (const n of dbNodes) {
      nodesById.set(n.id, {
        id: n.id,
        slug: n.slug,
        kind: n.kind,
        title: n.title,
        subtitle: n.subtitle,
        summary: n.summary,
        year: n.year,
        artwork_url: n.artworkUrl,
        accent_tone: n.accentTone,
        provenance: n.provenance,
      });
    }

    const tookMs = Number((performance.now() - start).toFixed(2));
    const response = assembleGraphResponse({
      root: rootNode,
      traversalEdges: rawEdges,
      nodesById,
      depth: query.depth,
      limit: query.limit,
      cached: false,
      tookMs,
    });

    this.metrics.recordGraphLatency(tookMs, false);
    await this.redis.setJson(cacheKey, response, config.GRAPH_CACHE_TTL_SECONDS);

    return response;
  }
}
