// ============================================================
// Zero-Trust Privacy Gateway — Input Anonymization Engine
// ============================================================

import OpenAI from 'openai';
import type { DetectedSpan, EntityType, ResolvedSpan, TokenManifest } from '../core/types';
import { computeHmacKey, formatToken } from '../core/crypto';
import { PII_PATTERNS } from './regex_patterns';

// ---- Structured PII Scanner (Regex-Based) ----

/**
 * Synchronously scans text for structured PII using regex patterns.
 * Returns an array of detected spans with positions and entity types.
 */
export function scanStructuredPII(text: string): DetectedSpan[] {
  const spans: DetectedSpan[] = [];

  for (const { entityType, pattern } of PII_PATTERNS) {
    // Create a new RegExp instance to reset lastIndex for each scan
    const regex = new RegExp(pattern.source, pattern.flags);
    let match: RegExpExecArray | null;

    while ((match = regex.exec(text)) !== null) {
      spans.push({
        start: match.index,
        end: match.index + match[0].length,
        entityType,
        value: match[0],
      });
    }
  }

  return spans;
}

// ---- Contextual PII Scanner (LLM NER) ----

const SYSTEM_PROMPT = `You are a strict PII entity extraction system. Your ONLY job is to extract person names from the provided text.

Rules:
1. Extract ONLY full person names (first name + last name, or full names).
2. Do NOT extract organization names, product names, place names, or any other entities.
3. Do NOT extract single common words that might be names but are used in a non-name context.
4. Return your response as a JSON array of objects.
5. Each object must have: "value" (the exact text), "start" (character start index), "end" (character end index).
6. If no person names are found, return an empty array: []
7. Return ONLY valid JSON. No explanations, no markdown, no extra text.`;

/**
 * Asynchronously scans text for contextual PII (person names) using
 * OpenAI gpt-4o-mini for Named Entity Recognition.
 */
export async function scanContextualPII(text: string): Promise<DetectedSpan[]> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey.includes('PASTE')) {
    console.warn('[PrivacyGuard] OPENAI_API_KEY not set, skipping contextual PII scan');
    return [];
  }

  try {
    const openai = new OpenAI({ apiKey });
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      temperature: 0,
      max_tokens: 1024,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: text },
      ],
      response_format: { type: 'json_object' },
    });

    const content = response.choices[0]?.message?.content;
    if (!content) return [];

    const parsed = JSON.parse(content);
    const entities: Array<{ value: string; start: number; end: number }> =
      Array.isArray(parsed) ? parsed : parsed.entities || parsed.names || [];

    // Validate and convert to DetectedSpan
    return entities
      .filter(
        (e) =>
          typeof e.value === 'string' &&
          typeof e.start === 'number' &&
          typeof e.end === 'number' &&
          e.value.length > 0 &&
          // Verify the extracted value actually matches the text at the given position
          text.substring(e.start, e.end) === e.value
      )
      .map((e) => ({
        start: e.start,
        end: e.end,
        entityType: 'PERSON_NAME' as EntityType,
        value: e.value,
      }));
  } catch (error) {
    console.error('[PrivacyGuard] Contextual PII scan failed:', error);
    return [];
  }
}

// ---- Span Deduplication ----

/**
 * Merges overlapping spans, keeping the longest span when overlaps occur.
 * Spans are sorted by start position, then by length (longest first).
 */
function deduplicateSpans(spans: DetectedSpan[]): DetectedSpan[] {
  if (spans.length === 0) return [];

  // Sort by start position ascending, then by length descending (keep longest)
  const sorted = [...spans].sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    return (b.end - b.start) - (a.end - a.start);
  });

  const merged: DetectedSpan[] = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    const current = sorted[i];
    const last = merged[merged.length - 1];

    // If current span overlaps with the last merged span, skip it
    // (we already have the longer one since we sorted by length desc)
    if (current.start < last.end) {
      // Keep the one that covers more text
      if (current.end > last.end) {
        // Extend the last span if the current one extends further
        // but only if they share the same entity type or the current is longer overall
        if ((current.end - current.start) > (last.end - last.start)) {
          merged[merged.length - 1] = current;
        }
      }
      continue;
    }

    merged.push(current);
  }

  return merged;
}

// ---- Main Anonymization Function ----

/**
 * Main anonymization pipeline:
 * 1. Runs regex-based structured PII detection
 * 2. Runs LLM-based contextual PII detection (person names)
 * 3. Merges and deduplicates spans
 * 4. Computes deterministic HMAC keys for each span
 * 5. Replaces raw PII with [ENT_xxxxxxxx] tokens
 *
 * @param text - The raw input text potentially containing PII
 * @returns TokenManifest with sanitized text and resolved spans
 */
export async function anonymize(text: string): Promise<TokenManifest> {
  // Step 1 & 2: Run both scanners in parallel
  const [structuredSpans, contextualSpans] = await Promise.all([
    Promise.resolve(scanStructuredPII(text)),
    scanContextualPII(text),
  ]);

  // Step 3: Merge and deduplicate
  const allSpans = deduplicateSpans([...structuredSpans, ...contextualSpans]);

  // Step 4: Compute HMAC keys for each span
  const resolvedSpans: ResolvedSpan[] = allSpans.map((span) => ({
    ...span,
    hmacKey: computeHmacKey(span.value, span.entityType),
  }));

  // Step 5: Replace PII with tokens (process from end to preserve positions)
  let sanitizedText = text;
  const sortedByEnd = [...resolvedSpans].sort((a, b) => b.start - a.start);

  for (const span of sortedByEnd) {
    const token = formatToken(span.hmacKey);
    sanitizedText =
      sanitizedText.substring(0, span.start) +
      token +
      sanitizedText.substring(span.end);
  }

  return {
    sanitizedText,
    spans: resolvedSpans,
  };
}
