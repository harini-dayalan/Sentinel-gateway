// ============================================================
// Zero-Trust Privacy Gateway — Core Type Definitions
// ============================================================

/**
 * Supported PII entity types for detection and classification.
 */
export type EntityType =
  | 'PERSON_NAME'
  | 'SSN'
  | 'EMAIL'
  | 'PHONE'
  | 'CREDIT_CARD';

/**
 * Represents a detected PII span within text.
 * Positions are character indices [start, end).
 */
export interface DetectedSpan {
  /** Start character index (inclusive) */
  start: number;
  /** End character index (exclusive) */
  end: number;
  /** Classified entity type */
  entityType: EntityType;
  /** The raw PII value extracted from text */
  value: string;
}

/**
 * A resolved span with its computed HMAC token key.
 */
export interface ResolvedSpan extends DetectedSpan {
  /** Deterministic 8-char hex HMAC key: used as [ENT_xxxxxxxx] */
  hmacKey: string;
}

/**
 * Manifest produced after anonymization, mapping tokens to spans.
 */
export interface TokenManifest {
  /** The sanitized text with PII replaced by [ENT_xxxxxxxx] tokens */
  sanitizedText: string;
  /** All resolved spans with HMAC keys */
  spans: ResolvedSpan[];
}

/**
 * Represents a PII vault record stored in Supabase.
 */
export interface VaultRecord {
  tokenId: string;
  hmacKey: string;
  realValue: string;
  entityType: EntityType;
  clientId: string;
  createdAt: string;
  deletedAt: string | null;
}

/**
 * Event emitted when a PII record is cryptographically erased.
 */
export interface ErasureEvent {
  tokenId: string;
  hmacKey: string;
  clientId: string;
  erasedAt: string;
  entityType: EntityType;
}

/**
 * A matched document chunk from the RAG vector store.
 */
export interface MatchedChunk {
  chunkId: string;
  clientId: string;
  content: string;
  similarity: number;
}

/**
 * Request payload for the /api/gateway/ingest endpoint.
 */
export interface IngestRequest {
  content: string;
  clientId: string;
}

/**
 * Response from the /api/gateway/ingest endpoint.
 */
export interface IngestResponse {
  chunkId: string;
  tokensDetected: number;
  sanitizedPreview: string;
}

/**
 * Request payload for the /api/gateway/query endpoint.
 */
export interface QueryRequest {
  query: string;
  clientId: string;
}
