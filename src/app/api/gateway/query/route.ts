// ============================================================
// Zero-Trust Privacy Gateway — Query API Route (Free Mode)
// ============================================================

import { NextRequest } from 'next/server';
import { getGuard } from '@/lib/guard/core/guard';
import { getVault } from '@/lib/guard/vault/supabase_vault';
import { generateEmbedding } from '@/lib/rag/embed';
import { retrieveChunks } from '@/lib/rag/retrieve';
import type { QueryRequest } from '@/lib/guard/core/types';

export const runtime = 'nodejs';

/**
 * POST /api/gateway/query
 *
 * Processes a user query through the full zero-trust pipeline:
 * 1. Anonymize the query (protect PII)
 * 2. Generate embedding on sanitized query
 * 3. Retrieve relevant sanitized chunks from vector store
 * 4. Generate response (OpenAI if available, local fallback otherwise)
 * 5. Stream the response through deanonymizer
 * 6. Return hydrated response to the user
 */
export async function POST(request: NextRequest): Promise<Response> {
  try {
    const body = (await request.json()) as QueryRequest;

    if (!body.query || !body.clientId) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: query, clientId' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const guard = getGuard();
    const vault = getVault();
    const supabase = vault.getClient();

    // Step 1: Anonymize the user's query
    const queryManifest = await guard.protectIngestion(body.query, body.clientId);
    const safeQuery = queryManifest.sanitizedText;

    // Step 2: Generate embedding on sanitized query
    const queryEmbedding = await generateEmbedding(safeQuery);

    // Step 3: Retrieve relevant sanitized chunks
    const chunks = await retrieveChunks(supabase, queryEmbedding, body.clientId, 5);
    const contextChunks = chunks.map((c) => c.content);

    // Step 4: Build the context
    const contextBlock = contextChunks.length > 0
      ? contextChunks.map((c, i) => `[Document ${i + 1}]:\n${c}`).join('\n\n')
      : 'No relevant documents found.';

    // Step 5: Try OpenAI, fall back to local response
    let responseStream: AsyncIterable<string>;

    const apiKey = process.env.OPENAI_API_KEY;
    let useOpenAI = false;

    if (apiKey && !apiKey.includes('PASTE')) {
      try {
        const { default: OpenAI } = await import('openai');
        const openai = new OpenAI({ apiKey });

        const systemPrompt = `You are a helpful enterprise assistant. Answer the user's question based on the provided context documents. If the context doesn't contain relevant information, say so.

Context:
${contextBlock}`;

        const completion = await openai.chat.completions.create({
          model: 'gpt-4o-mini',
          stream: true,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: safeQuery },
          ],
          temperature: 0.3,
          max_tokens: 2048,
        });

        responseStream = (async function* () {
          for await (const chunk of completion) {
            const content = chunk.choices[0]?.delta?.content;
            if (content) yield content;
          }
        })();
        useOpenAI = true;
      } catch (error: unknown) {
        const errMsg = error instanceof Error ? error.message : String(error);
        if (errMsg.includes('429') || errMsg.includes('quota') || errMsg.includes('billing')) {
          console.warn('[Query] OpenAI quota exceeded, using local response');
        } else {
          console.error('[Query] OpenAI error:', errMsg);
        }
      }
    }

    // Local fallback response
    if (!useOpenAI) {
      responseStream = generateLocalResponse(safeQuery, contextChunks);
    }

    // Step 6: Pipe through deanonymizer
    const hydratedStream = await guard.protectQueryStream(
      safeQuery,
      contextChunks,
      body.clientId,
      responseStream!
    );

    // Step 7: Convert to ReadableStream for Response
    const encoder = new TextEncoder();
    const readableStream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of hydratedStream) {
            controller.enqueue(encoder.encode(chunk));
          }
          controller.close();
        } catch (error) {
          controller.error(error);
        }
      },
    });

    return new Response(readableStream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Transfer-Encoding': 'chunked',
        'X-Privacy-Guard': 'active',
        'X-Tokens-Detected': String(queryManifest.spans.length),
      },
    });
  } catch (error) {
    console.error('[Query] Error:', error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : 'Internal server error',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

/**
 * Generate a local response based on context chunks (no LLM needed).
 * Simulates streaming by yielding words with small delays.
 */
async function* generateLocalResponse(
  query: string,
  contextChunks: string[]
): AsyncGenerator<string> {
  let response: string;

  if (contextChunks.length > 0) {
    response = `Based on the ingested documents, here is the relevant information:\n\n`;
    for (let i = 0; i < contextChunks.length; i++) {
      response += `**Document ${i + 1}:**\n${contextChunks[i]}\n\n`;
    }
    response += `\n---\n*This response was generated locally using RAG retrieval. The PII tokens shown above will be re-hydrated with real data through the Privacy Gateway's deanonymization layer.*`;
  } else {
    response = `No relevant documents were found for your query: "${query}".\n\nPlease ingest some documents first using the Ingest tab, then try querying again.`;
  }

  // Stream word by word for a natural feel
  const words = response.split(' ');
  for (const word of words) {
    yield word + ' ';
    await new Promise((resolve) => setTimeout(resolve, 30));
  }
}
