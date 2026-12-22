export const ENTITY_KINDS = [
  "MOVIE",
  "TV_SHOW",
  "ALBUM",
  "TRACK",
  "PERSON",
  "ORGANIZATION",
  "GENRE",
  "MOOD",
  "COUNTRY",
  "MOVEMENT",
] as const;
export type EntityKind = (typeof ENTITY_KINDS)[number];

export const MEDIA_KINDS: readonly EntityKind[] = [
  "MOVIE",
  "TV_SHOW",
  "ALBUM",
  "TRACK",
];

export const RELATIONSHIP_TYPES = [
  "DIRECTED_BY",
  "WRITTEN_BY",
  "COMPOSED_BY",
  "PERFORMED_BY",
  "STARS",
  "CINEMATOGRAPHY_BY",
  "FEATURES_TRACK",
  "PART_OF_ALBUM",
  "SOUNDTRACK_OF",
  "BELONGS_TO_GENRE",
  "SET_IN",
  "ORIGINATED_IN",
  "PART_OF_MOVEMENT",
  "HAS_MOOD",
  "INFLUENCED_BY",
  "SIMILAR_ATMOSPHERE",
  "RELATED_MOOD",
  "CULTURAL_ECHO",
] as const;
export type RelationshipType = (typeof RELATIONSHIP_TYPES)[number];

export const FACTUAL_RELATIONSHIP_TYPES: readonly RelationshipType[] = [
  "DIRECTED_BY",
  "WRITTEN_BY",
  "COMPOSED_BY",
  "PERFORMED_BY",
  "STARS",
  "CINEMATOGRAPHY_BY",
  "FEATURES_TRACK",
  "PART_OF_ALBUM",
  "SOUNDTRACK_OF",
  "BELONGS_TO_GENRE",
  "SET_IN",
  "ORIGINATED_IN",
  "PART_OF_MOVEMENT",
  "HAS_MOOD",
  "INFLUENCED_BY",
];

export const INFERRED_RELATIONSHIP_TYPES: readonly RelationshipType[] = [
  "SIMILAR_ATMOSPHERE",
  "RELATED_MOOD",
  "CULTURAL_ECHO",
];

export const PROVENANCE_SOURCES = [
  "SEED",
  "TMDB",
  "MUSICBRAINZ",
  "WIKIDATA",
  "EDITORIAL",
  "INFERRED_RULE",
] as const;
export type ProvenanceSource = (typeof PROVENANCE_SOURCES)[number];

export const LIBRARY_STATUSES = ["SAVED", "CONSUMED"] as const;
export type LibraryStatus = (typeof LIBRARY_STATUSES)[number];

export const ACTIVITY_TYPES = [
  "VIEW",
  "SEARCH",
  "GRAPH_EXPAND",
  "SAVE",
  "CONSUME",
  "CAPSULE_ADD",
  "TRAIL_SAVE",
  "AFTERHOURS_PICK",
] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const USER_ROLES = ["USER", "ADMIN"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ACCENT_TONES = [
  "paper",
  "acid",
  "orange",
  "pink",
  "blue",
  "violet",
] as const;
export type AccentTone = (typeof ACCENT_TONES)[number];

export interface EntitySummary {
  id: string;
  slug: string;
  kind: EntityKind;
  title: string;
  subtitle: string | null;
  summary: string | null;
  year: number | null;
  decade: number | null;
  countryCode: string | null;
  countryName: string | null;
  artworkUrl: string | null;
  accentTone: AccentTone;
  provenance: ProvenanceSource;
  sourceUrl: string | null;
  genres: string[];
  moods: string[];
}

export interface CreditEntry {
  id: string;
  role: string;
  billingOrder: number | null;
  characterName: string | null;
  person: {
    id: string;
    slug: string;
    title: string;
    kind: EntityKind;
    accentTone: AccentTone;
  };
}

export interface ExternalIdEntry {
  provider: ProvenanceSource;
  externalId: string;
  sourceUrl: string | null;
  updatedAt: string;
}

export interface RelatedConnection {
  relationshipId: string;
  direction: "OUTGOING" | "INCOMING";
  relationshipType: RelationshipType;
  isFactual: boolean;
  confidence: number;
  provenance: ProvenanceSource;
  explanation: string;
  entity: EntitySummary;
}

export interface EntityDetail extends EntitySummary {
  runtimeMinutes: number | null;
  metadata: Record<string, unknown>;
  credits: CreditEntry[];
  externalIds: ExternalIdEntry[];
  connections: RelatedConnection[];
  updatedAt: string;
}

export interface SearchResponse {
  items: EntitySummary[];
  nextCursor: string | null;
  totalEstimate: number;
  tookMs: number;
  facets: {
    kinds: { kind: EntityKind; count: number }[];
    decades: { decade: number; count: number }[];
    countries: { code: string; name: string; count: number }[];
  };
}

export interface GraphNode {
  id: string;
  slug: string;
  kind: EntityKind;
  title: string;
  subtitle: string | null;
  summary: string | null;
  year: number | null;
  artworkUrl: string | null;
  accentTone: AccentTone;
  depth: number;
  isRoot: boolean;
  provenance: ProvenanceSource;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  relationshipType: RelationshipType;
  label: string;
  isFactual: boolean;
  confidence: number;
  provenance: ProvenanceSource;
  explanation: string;
}

export interface GraphResponse {
  root: GraphNode;
  nodes: GraphNode[];
  edges: GraphEdge[];
  depth: number;
  truncated: boolean;
  cached: boolean;
  tookMs: number;
}

export interface AfterhoursMoodSummary {
  slug: string;
  label: string;
  prompt: string;
  eyebrow: string;
  description: string;
  accentTone: AccentTone;
  artLabel: string;
  entityCount: number;
}

export interface ScoreComponent {
  factor: "mood" | "genre" | "era" | "country" | "graph" | "preference";
  label: string;
  points: number;
  maxPoints: number;
  detail: string;
}

export interface AfterhoursRankedItem {
  entity: EntitySummary;
  score: number;
  breakdown: ScoreComponent[];
  reasons: string[];
}

export interface AfterhoursResponse {
  mood: AfterhoursMoodSummary;
  items: AfterhoursRankedItem[];
  personalized: boolean;
  tookMs: number;
}

export interface ArchiveFacetItem {
  key: string;
  label: string;
  count: number;
  subtitle?: string;
}

export interface ArchiveResponse {
  countries: ArchiveFacetItem[];
  decades: ArchiveFacetItem[];
  genres: ArchiveFacetItem[];
  movements: ArchiveFacetItem[];
  creators: ArchiveFacetItem[];
  timeline: {
    year: number;
    slug: string;
    title: string;
    kind: EntityKind;
    countryName: string | null;
    accentTone: AccentTone;
  }[];
}

export interface CapsuleItemDto {
  id: string;
  position: number;
  note: string | null;
  entity: EntitySummary;
}

export interface CapsuleSummary {
  id: string;
  slug: string;
  title: string;
  description: string;
  coverText: string;
  accentTone: AccentTone;
  isPublic: boolean;
  curatorName: string;
  curatorId: string;
  itemCount: number;
  updatedAt: string;
}

export interface CapsuleDetail extends CapsuleSummary {
  items: CapsuleItemDto[];
}

export interface LibraryEntryDto {
  id: string;
  status: LibraryStatus;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  entity: EntitySummary;
}

export interface TrailStepDto {
  position: number;
  note: string | null;
  relationshipFromPrev: string | null;
  entity: EntitySummary;
}

export interface TrailSummary {
  id: string;
  title: string;
  description: string | null;
  isPublic: boolean;
  createdAt: string;
  steps: TrailStepDto[];
}

export interface CulturalDnaBreakdownItem {
  label: string;
  count: number;
  share: number;
}

export interface CulturalDnaReport {
  generatedAt: string;
  summaryNote: string;
  totals: {
    saved: number;
    consumed: number;
    trails: number;
    capsules: number;
    explicitActions: number;
  };
  mediaBalance: CulturalDnaBreakdownItem[];
  decades: CulturalDnaBreakdownItem[];
  countries: CulturalDnaBreakdownItem[];
  moods: CulturalDnaBreakdownItem[];
  creators: CulturalDnaBreakdownItem[];
  timeline: {
    month: string;
    saved: number;
    consumed: number;
    graphExplores: number;
  }[];
}

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt: string;
}

export interface IngestionJobDto {
  id: string;
  provider: ProvenanceSource;
  jobType: string;
  targetExternalId: string;
  status: "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED";
  attempts: number;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}
