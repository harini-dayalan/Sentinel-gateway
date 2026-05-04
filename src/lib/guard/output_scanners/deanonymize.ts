// ============================================================
// Zero-Trust Privacy Gateway — Output Stream Deanonymization
// ============================================================

/**
 * Async generator that intercepts an LLM streaming response and
 * re-hydrates [ENT_xxxxxxxx] tokens with their real PII values.
 *
 * Handles the critical edge case where a token is split across
 * two or more streaming chunks (e.g., "[ENT_3a" in one chunk
 * and "7f9b2c]" in the next).
 */

/** Regex to find complete tokens in text */
const COMPLETE_TOKEN_RE = /\[ENT_[0-9a-f]{8}\]/g;

/** Regex to detect a potentially incomplete token at end of a string */
const PARTIAL_TOKEN_RE = /\[ENT_[0-9a-f]{0,7}$/;

/** Regex to detect an opening bracket that might start a token */
const POTENTIAL_START_RE = /\[$/;

/**
 * Deanonymize a streaming LLM response by replacing tokens with real values.
 *
 * @param stream - Async iterable of string chunks from the LLM
 * @param vaultMap - Map of hmacKey (8-char hex) -> realValue
 * @yields Hydrated string chunks with PII restored
 */
export async function* deanonymizeStream(
  stream: AsyncIterable<string>,
  vaultMap: Record<string, string>
): AsyncGenerator<string, void, undefined> {
  let buffer = '';

  for await (const chunk of stream) {
    buffer += chunk;

    // Check if the buffer ends with a potentially incomplete token
    const partialMatch = buffer.match(PARTIAL_TOKEN_RE);
    const potentialStart = buffer.match(POTENTIAL_START_RE);

    if (partialMatch) {
      // We have a partial token at the end — hold it in the buffer
      const safeText = buffer.substring(0, partialMatch.index!);
      const hydrated = replaceTokens(safeText, vaultMap);
      if (hydrated.length > 0) {
        yield hydrated;
      }
      buffer = buffer.substring(partialMatch.index!);
    } else if (potentialStart) {
      // Ends with just "[" — might be start of a token
      const safeText = buffer.substring(0, buffer.length - 1);
      const hydrated = replaceTokens(safeText, vaultMap);
      if (hydrated.length > 0) {
        yield hydrated;
      }
      buffer = '[';
    } else {
      // No partial tokens — safe to process the entire buffer
      const hydrated = replaceTokens(buffer, vaultMap);
      if (hydrated.length > 0) {
        yield hydrated;
      }
      buffer = '';
    }
  }

  // Flush any remaining buffer content
  if (buffer.length > 0) {
    const hydrated = replaceTokens(buffer, vaultMap);
    yield hydrated;
  }
}

/**
 * Replace all complete [ENT_xxxxxxxx] tokens in text with vault values.
 *
 * @param text - Text potentially containing tokens
 * @param vaultMap - Map of hmacKey -> realValue
 * @returns Text with tokens replaced by real values (or left as-is if not in vault)
 */
function replaceTokens(
  text: string,
  vaultMap: Record<string, string>
): string {
  return text.replace(COMPLETE_TOKEN_RE, (fullMatch) => {
    // Extract the 8-char hex key from [ENT_xxxxxxxx]
    const hmacKey = fullMatch.substring(5, 13);
    return vaultMap[hmacKey] ?? fullMatch;
  });
}

/**
 * Deanonymize a complete (non-streaming) text string.
 * Convenience function for non-streaming use cases.
 *
 * @param text - Complete text with tokens
 * @param vaultMap - Map of hmacKey -> realValue
 * @returns Fully hydrated text
 */
export function deanonymizeText(
  text: string,
  vaultMap: Record<string, string>
): string {
  return replaceTokens(text, vaultMap);
}
