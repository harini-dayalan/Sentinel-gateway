// ============================================================
// Zero-Trust Privacy Gateway — Guard Orchestrator
// ============================================================

import { anonymize } from '../input_scanners/anonymize';
import { deanonymizeStream } from '../output_scanners/deanonymize';
import { getVault, PiiVault } from '../vault/supabase_vault';
import { TOKEN_PATTERN } from './crypto';
import type { TokenManifest } from './types';

/**
 * PrivacyGuard is the main orchestrator that coordinates the
 * full privacy lifecycle:
 *
 * 1. Ingestion Protection: anonymize → vault → safe text for RAG
 * 2. Query Protection: anonymize query → retrieve safe chunks →
 *    LLM completion → deanonymize stream → hydrated response
 */
export class PrivacyGuard {
  private vault: PiiVault;

  constructor(vault?: PiiVault) {
    this.vault = vault ?? getVault();
  }

  /**
   * Protect ingestion by anonymizing raw content and storing PII in the vault.
   *
   * Flow:
   * 1. Run anonymization pipeline (regex + LLM NER)
   * 2. Store detected spans in the vault (upsert, deduplicated)
   * 3. Return sanitized text safe for embedding/RAG storage
   *
   * @param rawContent - Raw text potentially containing PII
   * @param clientId - Client/tenant identifier
   * @returns TokenManifest with sanitized text and resolved spans
   */
  async protectIngestion(
    rawContent: string,
    clientId: string
  ): Promise<TokenManifest> {
    // Step 1: Anonymize the content
    const manifest = await anonymize(rawContent);

    // Step 2: Store spans in the vault (if any were detected)
    if (manifest.spans.length > 0) {
      await this.vault.storeSpans(manifest.spans, clientId);
    }

    // Step 3: Return the sanitized text (safe for RAG/LLM)
    return manifest;
  }

  /**
   * Protect a query stream by resolving tokens and deanonymizing the LLM response.
   *
   * Flow:
   * 1. Extract all [ENT_xxxxxxxx] tokens from the safe query and context chunks
   * 2. Batch-resolve tokens from the vault
   * 3. Pipe the LLM stream through the deanonymizer
   * 4. Yield hydrated response chunks
   *
   * @param safeQuery - Anonymized query text
   * @param contextChunks - Retrieved RAG context chunks (already sanitized)
   * @param clientId - Client/tenant identifier
   * @param llmStream - Async iterable of string chunks from the LLM
   * @returns AsyncGenerator yielding hydrated string chunks
   */
  async protectQueryStream(
    safeQuery: string,
    contextChunks: string[],
    clientId: string,
    llmStream: AsyncIterable<string>
  ): Promise<AsyncGenerator<string, void, undefined>> {
    // Step 1: Extract all unique tokens from query and context
    const allText = [safeQuery, ...contextChunks].join(' ');
    const hmacKeys = extractHmacKeys(allText);

    // Step 2: Resolve tokens from vault
    const vaultMap = await this.vault.resolveTokens(hmacKeys);

    // Step 3: Return the deanonymized stream
    return deanonymizeStream(llmStream, vaultMap);
  }
}

/**
 * Extract unique HMAC keys from text containing [ENT_xxxxxxxx] tokens.
 */
function extractHmacKeys(text: string): string[] {
  const keys = new Set<string>();
  const regex = new RegExp(TOKEN_PATTERN.source, TOKEN_PATTERN.flags);
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    keys.add(match[1]); // capture group is the 8-char hex key
  }

  return Array.from(keys);
}

// Singleton instance
let guardInstance: PrivacyGuard | null = null;

/**
 * Get the singleton PrivacyGuard instance.
 */
export function getGuard(): PrivacyGuard {
  if (!guardInstance) {
    guardInstance = new PrivacyGuard();
  }
  return guardInstance;
}
