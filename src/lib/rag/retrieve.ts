// ============================================================
// Zero-Trust Privacy Gateway — RAG Retrieval
// ============================================================

import type { SupabaseClient } from '@supabase/supabase-js';
import type { MatchedChunk } from '../guard/core/types';

/**
 * Retrieve the most similar document chunks for a given query embedding
 * using cosine similarity via Supabase's match_chunks RPC function.
 *
 * All content in document_chunks is already sanitized (PII replaced with tokens).
 *
 * @param client - Supabase client instance
 * @param queryEmbedding - 1536-dimensional embedding of the sanitized query
 * @param clientId - Client/tenant identifier for filtering
 * @param matchCount - Maximum number of chunks to return (default: 5)
 * @returns Array of matched chunks sorted by similarity (descending)
 */
export async function retrieveChunks(
  client: SupabaseClient,
  queryEmbedding: number[],
  clientId: string,
  matchCount: number = 5
): Promise<MatchedChunk[]> {
  const { data, error } = await client.rpc('match_chunks', {
    query_embedding: queryEmbedding,
    match_count: matchCount,
    filter_client: clientId,
  });

  if (error) {
    console.error('[RAG] Retrieval failed:', error.message);
    throw new Error(`RAG retrieval failed: ${error.message}`);
  }

  return (data ?? []).map((row: Record<string, unknown>) => ({
    chunkId: row.chunk_id as string,
    clientId: row.client_id as string,
    content: row.content as string,
    similarity: row.similarity as number,
  }));
}
