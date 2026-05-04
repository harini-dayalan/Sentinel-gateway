// ============================================================
// Zero-Trust Privacy Gateway — Ingest API Route
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { getGuard } from '@/lib/guard/core/guard';
import { getVault } from '@/lib/guard/vault/supabase_vault';
import { generateEmbedding } from '@/lib/rag/embed';
import type { IngestRequest, IngestResponse } from '@/lib/guard/core/types';

export const runtime = 'nodejs';

/**
 * POST /api/gateway/ingest
 *
 * Ingests raw content, anonymizes PII, generates embeddings on the
 * sanitized text, and stores the chunk in the vector database.
 *
 * Flow:
 * 1. Receive raw content + clientId
 * 2. Run PrivacyGuard.protectIngestion() — anonymize + vault
 * 3. Generate embedding on sanitized text
 * 4. Insert sanitized chunk + embedding into document_chunks
 * 5. Return chunk ID and detection stats
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = (await request.json()) as IngestRequest;

    // Validate request
    if (!body.content || !body.clientId) {
      return NextResponse.json(
        { error: 'Missing required fields: content, clientId' },
        { status: 400 }
      );
    }

    const guard = getGuard();
    const vault = getVault();

    // Step 1: Protect ingestion — anonymize PII and store in vault
    const manifest = await guard.protectIngestion(body.content, body.clientId);

    // Step 2: Generate embedding on SANITIZED text only
    const embedding = await generateEmbedding(manifest.sanitizedText);

    // Step 3: Insert sanitized chunk into document_chunks
    const supabase = vault.getClient();
    const { data: chunk, error: insertError } = await supabase
      .from('document_chunks')
      .insert({
        client_id: body.clientId,
        content: manifest.sanitizedText,
        embedding,
      })
      .select('chunk_id')
      .single();

    if (insertError) {
      console.error('[Ingest] Chunk insertion failed:', insertError.message);
      return NextResponse.json(
        { error: `Storage failed: ${insertError.message}` },
        { status: 500 }
      );
    }

    // Step 4: Return response (never include raw PII)
    const response: IngestResponse = {
      chunkId: chunk.chunk_id,
      tokensDetected: manifest.spans.length,
      sanitizedPreview: manifest.sanitizedText.substring(0, 200),
    };

    return NextResponse.json(response, { status: 201 });
  } catch (error) {
    console.error('[Ingest] Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
