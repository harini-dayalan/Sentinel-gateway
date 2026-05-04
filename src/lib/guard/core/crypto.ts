// ============================================================
// Zero-Trust Privacy Gateway — Deterministic HMAC Token Generation
// ============================================================

import { createHmac } from 'node:crypto';

/**
 * Compute a deterministic HMAC key for a given PII value and entity type.
 *
 * Uses HMAC-SHA256 with a server-side secret to produce a deterministic
 * 8-character hex string. This ensures the same PII value always maps
 * to the same synthetic token, enabling deduplication across documents.
 *
 * @param value - The raw PII string (e.g., "John Doe", "555-12-3456")
 * @param entityType - The classified entity type (e.g., "PERSON_NAME")
 * @returns An 8-character lowercase hex string
 * @throws If TOKEN_SECRET environment variable is not set
 */
export function computeHmacKey(value: string, entityType: string): string {
  const secret = process.env.TOKEN_SECRET;
  if (!secret) {
    throw new Error(
      'TOKEN_SECRET environment variable is required for HMAC computation'
    );
  }

  const hmac = createHmac('sha256', secret);
  hmac.update(`${entityType}:${value}`);
  const fullHash = hmac.digest('hex');

  // Return exactly 8 hex characters for the [ENT_xxxxxxxx] format
  return fullHash.substring(0, 8);
}

/**
 * Formats an HMAC key into the standard token format.
 *
 * @param hmacKey - The 8-character hex HMAC key
 * @returns Formatted token string, e.g., "[ENT_3a7f9b2c]"
 */
export function formatToken(hmacKey: string): string {
  return `[ENT_${hmacKey}]`;
}

/**
 * Regex pattern to detect tokens in text.
 * Matches the exact format: [ENT_xxxxxxxx] where x is a lowercase hex char.
 */
export const TOKEN_PATTERN = /\[ENT_([0-9a-f]{8})\]/g;
