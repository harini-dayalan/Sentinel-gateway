// ============================================================
// Zero-Trust Privacy Gateway — Erasure API Route
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { getVault } from '@/lib/guard/vault/supabase_vault';
import {
  signErasureEvent,
  computeHmacHash,
  generateErasurePDF,
} from '@/lib/certificates/issue_cert';

export const runtime = 'nodejs';

/**
 * DELETE /api/gateway/erase/[tokenId]
 *
 * Cryptographically erases a PII record from the vault and generates
 * a signed PDF certificate proving the deletion.
 *
 * Flow:
 * 1. Execute vault.cryptographicErase() — soft delete + tombstone
 * 2. Sign the erasure event with RSA-SHA256
 * 3. Store certificate in immutable erasure_certificates ledger
 * 4. Generate PDF certificate
 * 5. Return PDF as downloadable attachment
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: { tokenId: string } }
): Promise<Response> {
  try {
    const { tokenId } = params;

    // Extract clientId from query params or auth header
    const clientId = request.nextUrl.searchParams.get('clientId');
    if (!clientId) {
      return NextResponse.json(
        { error: 'Missing required query parameter: clientId' },
        { status: 400 }
      );
    }

    const vault = getVault();

    // Step 1: Cryptographically erase the record
    const erasureEvent = await vault.cryptographicErase(tokenId, clientId);

    // Step 2: Sign the erasure event
    const signature = signErasureEvent(erasureEvent);

    // Step 3: Compute HMAC hash for the ledger
    const hmacHash = computeHmacHash(erasureEvent.hmacKey);

    // Step 4: Store certificate in immutable ledger
    const certId = await vault.storeErasureCertificate(
      tokenId,
      signature,
      hmacHash
    );

    // Step 5: Generate PDF certificate
    const pdfBuffer = await generateErasurePDF(erasureEvent, signature, certId);

    // Step 6: Return PDF as downloadable file
    return new Response(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="erasure-certificate-${certId}.pdf"`,
        'Content-Length': String(pdfBuffer.length),
        'X-Certificate-Id': certId,
        'X-Erased-At': erasureEvent.erasedAt,
      },
    });
  } catch (error) {
    console.error('[Erase] Error:', error);

    const message = error instanceof Error ? error.message : 'Internal server error';
    const status = message.includes('not found') ? 404 : 500;

    return NextResponse.json({ error: message }, { status });
  }
}
