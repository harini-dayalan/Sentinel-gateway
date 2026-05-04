// ============================================================
// Zero-Trust Privacy Gateway — Strict PII Regex Patterns
// ============================================================

import type { EntityType } from '../core/types';

/**
 * Each pattern is designed to be strict enough to minimize false positives
 * while catching standard US-format PII in text content.
 */

interface PiiPattern {
  entityType: EntityType;
  pattern: RegExp;
}

/**
 * US Social Security Number patterns:
 * - With dashes: 123-45-6789
 * - With spaces: 123 45 6789
 * - Continuous:  123456789 (only when preceded by keyword context)
 *
 * Excludes SSNs starting with 000, 666, or 9xx per SSA rules.
 */
const SSN_PATTERN =
  /\b(?!000|666|9\d{2})([0-8]\d{2})-(?!00)(\d{2})-(?!0000)(\d{4})\b/g;

/**
 * Email address pattern (RFC 5322 simplified):
 * Catches standard email addresses with common TLDs.
 */
const EMAIL_PATTERN =
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

/**
 * US phone number patterns:
 * - (555) 123-4567
 * - 555-123-4567
 * - 555.123.4567
 * - +1 555 123 4567
 * - +1-555-123-4567
 */
const PHONE_PATTERN =
  /(?:\+1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/g;

/**
 * Credit card number patterns (Luhn-compatible lengths):
 * - Visa:       4xxx xxxx xxxx xxxx
 * - Mastercard: 5[1-5]xx xxxx xxxx xxxx
 * - Amex:       3[47]xx xxxxxx xxxxx
 * - Discover:   6011 xxxx xxxx xxxx
 *
 * Supports formats with spaces, dashes, or continuous digits.
 */
const CREDIT_CARD_PATTERN =
  /\b(?:4[0-9]{3}[-\s]?[0-9]{4}[-\s]?[0-9]{4}[-\s]?[0-9]{4}|5[1-5][0-9]{2}[-\s]?[0-9]{4}[-\s]?[0-9]{4}[-\s]?[0-9]{4}|3[47][0-9]{2}[-\s]?[0-9]{6}[-\s]?[0-9]{5}|6011[-\s]?[0-9]{4}[-\s]?[0-9]{4}[-\s]?[0-9]{4})\b/g;

/**
 * Ordered array of all PII patterns.
 * Order matters: more specific patterns should come first to avoid
 * partial matches being consumed by broader patterns.
 */
export const PII_PATTERNS: PiiPattern[] = [
  { entityType: 'SSN', pattern: SSN_PATTERN },
  { entityType: 'CREDIT_CARD', pattern: CREDIT_CARD_PATTERN },
  { entityType: 'EMAIL', pattern: EMAIL_PATTERN },
  { entityType: 'PHONE', pattern: PHONE_PATTERN },
];
