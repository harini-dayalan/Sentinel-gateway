-- ============================================================
-- Zero-Trust Privacy Gateway — Supabase Schema
-- ============================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS vector;

-- Enum for entity types
CREATE TYPE entity_type AS ENUM (
  'PERSON_NAME',
  'SSN',
  'EMAIL',
  'PHONE',
  'CREDIT_CARD'
);

-- ============================================================
-- PII Vault: Stores encrypted real values mapped to HMAC tokens
-- ============================================================
CREATE TABLE IF NOT EXISTS pii_vault (
  token_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hmac_key   TEXT UNIQUE NOT NULL,
  real_value TEXT NOT NULL,           -- encrypted at rest via Supabase column encryption or app-level
  entity_type entity_type NOT NULL,
  client_id  TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_pii_vault_hmac ON pii_vault (hmac_key);
CREATE INDEX idx_pii_vault_client ON pii_vault (client_id);
CREATE INDEX idx_pii_vault_deleted ON pii_vault (deleted_at) WHERE deleted_at IS NULL;

-- Row Level Security
ALTER TABLE pii_vault ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access on pii_vault"
  ON pii_vault
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- ============================================================
-- Erasure Certificates: Immutable ledger of cryptographic deletions
-- ============================================================
CREATE TABLE IF NOT EXISTS erasure_certificates (
  cert_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_id   UUID NOT NULL REFERENCES pii_vault(token_id),
  signature  TEXT NOT NULL,           -- RSA-signed JSON payload
  hmac_hash  TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Prevent mutations on the immutable ledger
CREATE RULE prevent_update_erasure AS
  ON UPDATE TO erasure_certificates
  DO INSTEAD NOTHING;

CREATE RULE prevent_delete_erasure AS
  ON DELETE TO erasure_certificates
  DO INSTEAD NOTHING;

-- Row Level Security
ALTER TABLE erasure_certificates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access on erasure_certificates"
  ON erasure_certificates
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- ============================================================
-- Document Chunks: RAG vector store for sanitized content
-- ============================================================
CREATE TABLE IF NOT EXISTS document_chunks (
  chunk_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id  TEXT NOT NULL,
  content    TEXT NOT NULL,
  embedding  vector(1536),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_document_chunks_client ON document_chunks (client_id);

-- Row Level Security
ALTER TABLE document_chunks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access on document_chunks"
  ON document_chunks
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- ============================================================
-- RPC: Cosine similarity search for RAG retrieval
-- ============================================================
CREATE OR REPLACE FUNCTION match_chunks(
  query_embedding vector(1536),
  match_count     INT DEFAULT 5,
  filter_client   TEXT DEFAULT NULL
)
RETURNS TABLE (
  chunk_id   UUID,
  client_id  TEXT,
  content    TEXT,
  similarity FLOAT
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    dc.chunk_id,
    dc.client_id,
    dc.content,
    1 - (dc.embedding <=> query_embedding) AS similarity
  FROM document_chunks dc
  WHERE
    (filter_client IS NULL OR dc.client_id = filter_client)
  ORDER BY dc.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;
