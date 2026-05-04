// ============================================================
// Zero-Trust Privacy Gateway — Embedding Generation (Free Mode)
// ============================================================

/**
 * Generate a deterministic embedding vector for the given text.
 * 
 * Uses a local hash-based embedding (free, no API needed).
 * For production, can be swapped with OpenAI text-embedding-3-small.
 *
 * @param text - Sanitized text to embed
 * @returns 1536-dimensional embedding vector
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  return localEmbedding(text);
}

/**
 * Simple hash-based local embedding generator.
 * Produces deterministic 1536-dim vectors from text content.
 */
function localEmbedding(text: string): number[] {
  const embedding = new Array(1536).fill(0);
  const normalized = text.toLowerCase().trim();

  for (let i = 0; i < normalized.length; i++) {
    const charCode = normalized.charCodeAt(i);
    const idx = (charCode * (i + 1) * 31) % 1536;
    embedding[idx] += (charCode - 96) / (normalized.length * 10);
  }

  // Normalize the vector
  const magnitude = Math.sqrt(
    embedding.reduce((sum: number, val: number) => sum + val * val, 0)
  );
  if (magnitude > 0) {
    for (let i = 0; i < embedding.length; i++) {
      embedding[i] /= magnitude;
    }
  }

  return embedding;
}
