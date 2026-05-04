// ============================================================
// Zero-Trust Privacy Gateway — Supabase PII Vault
// ============================================================

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { ResolvedSpan, ErasureEvent, EntityType } from '../core/types';

/**
 * Secure vault for PII storage and lifecycle management.
 *
 * Uses the Supabase service role key to bypass RLS for server-side operations.
 * Raw PII is stored in the `pii_vault` table and can be cryptographically
 * erased (soft-deleted) with an immutable audit trail.
 */
export class PiiVault {
  private client: SupabaseClient;

  constructor() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !serviceKey) {
      throw new Error(
        'NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required'
      );
    }

    this.client = createClient(url, serviceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }

  /**
   * Store resolved PII spans in the vault.
   *
   * Uses upsert with ON CONFLICT DO NOTHING to handle deduplication —
   * the same PII value always produces the same HMAC key, so we only
   * store it once.
   *
   * @param spans - Array of resolved spans with HMAC keys
   * @param clientId - The client/tenant identifier
   */
  async storeSpans(spans: ResolvedSpan[], clientId: string): Promise<void> {
    if (spans.length === 0) return;

    const records = spans.map((span) => ({
      hmac_key: span.hmacKey,
      real_value: span.value,
      entity_type: span.entityType,
      client_id: clientId,
    }));

    const { error } = await this.client
      .from('pii_vault')
      .upsert(records, {
        onConflict: 'hmac_key',
        ignoreDuplicates: true,
      });

    if (error) {
      console.error('[PiiVault] Failed to store spans:', error.message);
      throw new Error(`Vault storage failed: ${error.message}`);
    }
  }

  /**
   * Resolve HMAC keys to their original PII values.
   *
   * Only returns values where `deleted_at IS NULL`, ensuring
   * cryptographically erased records cannot be re-hydrated.
   *
   * @param hmacKeys - Array of 8-char hex HMAC keys to resolve
   * @returns Map of hmacKey -> realValue
   */
  async resolveTokens(
    hmacKeys: string[]
  ): Promise<Record<string, string>> {
    if (hmacKeys.length === 0) return {};

    const { data, error } = await this.client
      .from('pii_vault')
      .select('hmac_key, real_value')
      .in('hmac_key', hmacKeys)
      .is('deleted_at', null);

    if (error) {
      console.error('[PiiVault] Failed to resolve tokens:', error.message);
      throw new Error(`Vault resolution failed: ${error.message}`);
    }

    const map: Record<string, string> = {};
    for (const row of data ?? []) {
      map[row.hmac_key] = row.real_value;
    }

    return map;
  }

  /**
   * Cryptographically erase a PII record by setting `deleted_at`.
   *
   * This is a soft delete — the record remains in the vault but cannot
   * be resolved. This provides an auditable erasure trail for GDPR/CCPA
   * compliance.
   *
   * @param tokenId - UUID of the vault record to erase
   * @param clientId - Client ID for access control verification
   * @returns ErasureEvent describing the erasure action
   * @throws If the record is not found or already erased
   */
  async cryptographicErase(
    tokenId: string,
    clientId: string
  ): Promise<ErasureEvent> {
    // First, fetch the record to verify it exists and belongs to the client
    const { data: record, error: fetchError } = await this.client
      .from('pii_vault')
      .select('token_id, hmac_key, entity_type, client_id')
      .eq('token_id', tokenId)
      .eq('client_id', clientId)
      .is('deleted_at', null)
      .single();

    if (fetchError || !record) {
      throw new Error(
        `Record not found or already erased: ${fetchError?.message || 'no record'}`
      );
    }

    // Perform the soft delete
    const erasedAt = new Date().toISOString();
    const { error: updateError } = await this.client
      .from('pii_vault')
      .update({ deleted_at: erasedAt })
      .eq('token_id', tokenId);

    if (updateError) {
      throw new Error(`Erasure failed: ${updateError.message}`);
    }

    // Overwrite the real_value with a tombstone to ensure true data destruction
    const { error: tombstoneError } = await this.client
      .from('pii_vault')
      .update({ real_value: '[ERASED]' })
      .eq('token_id', tokenId);

    if (tombstoneError) {
      console.error('[PiiVault] Tombstone write failed:', tombstoneError.message);
      // Non-fatal: the record is already soft-deleted
    }

    return {
      tokenId: record.token_id,
      hmacKey: record.hmac_key,
      clientId: record.client_id,
      erasedAt,
      entityType: record.entity_type as EntityType,
    };
  }

  /**
   * Store an erasure certificate in the immutable ledger.
   */
  async storeErasureCertificate(
    tokenId: string,
    signature: string,
    hmacHash: string
  ): Promise<string> {
    const { data, error } = await this.client
      .from('erasure_certificates')
      .insert({
        token_id: tokenId,
        signature,
        hmac_hash: hmacHash,
      })
      .select('cert_id')
      .single();

    if (error) {
      throw new Error(`Failed to store erasure certificate: ${error.message}`);
    }

    return data.cert_id;
  }

  /**
   * Get the underlying Supabase client for direct operations (e.g., RAG).
   */
  getClient(): SupabaseClient {
    return this.client;
  }
}

// Singleton instance
let vaultInstance: PiiVault | null = null;

/**
 * Get the singleton PiiVault instance.
 */
export function getVault(): PiiVault {
  if (!vaultInstance) {
    vaultInstance = new PiiVault();
  }
  return vaultInstance;
}
