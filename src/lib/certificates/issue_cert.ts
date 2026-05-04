// ============================================================
// Zero-Trust Privacy Gateway — Erasure Certificate Generation
// ============================================================

import forge from 'node-forge';
import PDFDocument from 'pdfkit';
import { createHash } from 'node:crypto';
import type { ErasureEvent } from '../guard/core/types';

/**
 * Generate an RSA key pair for certificate signing.
 * In production, keys should be loaded from a secure key vault.
 */
function getSigningKey(): { privateKey: forge.pki.rsa.PrivateKey; publicKeyPem: string } {
  const privateKeyPem = process.env.ERASURE_PRIVATE_KEY;

  if (privateKeyPem) {
    const privateKey = forge.pki.privateKeyFromPem(privateKeyPem);
    const publicKey = forge.pki.setRsaPublicKey(privateKey.n, privateKey.e);
    return {
      privateKey,
      publicKeyPem: forge.pki.publicKeyToPem(publicKey),
    };
  }

  // Generate ephemeral key pair for development
  console.warn('[ErasureCert] No ERASURE_PRIVATE_KEY set, generating ephemeral key pair');
  const keyPair = forge.pki.rsa.generateKeyPair({ bits: 2048, e: 0x10001 });
  return {
    privateKey: keyPair.privateKey,
    publicKeyPem: forge.pki.publicKeyToPem(keyPair.publicKey),
  };
}

/**
 * Digitally sign an erasure event payload using RSA-SHA256.
 *
 * @param event - The erasure event to sign
 * @returns Base64-encoded RSA signature
 */
export function signErasureEvent(event: ErasureEvent): string {
  const { privateKey } = getSigningKey();

  const payload = JSON.stringify({
    tokenId: event.tokenId,
    hmacKey: event.hmacKey,
    clientId: event.clientId,
    erasedAt: event.erasedAt,
    entityType: event.entityType,
  });

  const md = forge.md.sha256.create();
  md.update(payload, 'utf8');

  const signature = privateKey.sign(md);
  return forge.util.encode64(signature);
}

/**
 * Compute a SHA-256 hash of the HMAC key for the erasure certificate ledger.
 */
export function computeHmacHash(hmacKey: string): string {
  return createHash('sha256').update(hmacKey).digest('hex');
}

/**
 * Generate a professional PDF erasure certificate.
 *
 * The certificate proves that PII data associated with the given token
 * was cryptographically erased and the erasure was digitally signed.
 *
 * @param event - The erasure event details
 * @param signature - The RSA digital signature (base64)
 * @param certId - The certificate ID from the database
 * @returns Buffer containing the PDF document
 */
export async function generateErasurePDF(
  event: ErasureEvent,
  signature: string,
  certId: string
): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 72, bottom: 72, left: 72, right: 72 },
      info: {
        Title: `Erasure Certificate — ${certId}`,
        Author: 'Zero-Trust Privacy Gateway',
        Subject: 'Cryptographic Data Erasure Certificate',
        Keywords: 'GDPR, CCPA, erasure, PII, compliance',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width - 144; // margins

    // ---- Header ----
    doc
      .rect(0, 0, doc.page.width, 140)
      .fill('#0F172A');

    doc
      .font('Helvetica-Bold')
      .fontSize(28)
      .fillColor('#FFFFFF')
      .text('CERTIFICATE OF DATA ERASURE', 72, 40, {
        width: pageWidth,
        align: 'center',
      });

    doc
      .font('Helvetica')
      .fontSize(11)
      .fillColor('#94A3B8')
      .text('Zero-Trust Privacy Gateway — Cryptographic Proof of Deletion', 72, 80, {
        width: pageWidth,
        align: 'center',
      });

    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor('#64748B')
      .text(`Certificate ID: ${certId}`, 72, 105, {
        width: pageWidth,
        align: 'center',
      });

    // ---- Body ----
    let y = 170;

    doc
      .fillColor('#0F172A')
      .font('Helvetica-Bold')
      .fontSize(14)
      .text('Erasure Details', 72, y);

    y += 30;

    // Details table
    const details = [
      ['Token ID', event.tokenId],
      ['Entity Type', event.entityType],
      ['Client ID', event.clientId],
      ['Erased At', new Date(event.erasedAt).toUTCString()],
      ['Certificate Issued', new Date().toUTCString()],
    ];

    for (const [label, value] of details) {
      doc
        .font('Helvetica-Bold')
        .fontSize(10)
        .fillColor('#475569')
        .text(`${label}:`, 72, y);

      doc
        .font('Helvetica')
        .fontSize(10)
        .fillColor('#0F172A')
        .text(value, 200, y);

      y += 22;
    }

    y += 20;

    // ---- Compliance Statement ----
    doc
      .font('Helvetica-Bold')
      .fontSize(14)
      .fillColor('#0F172A')
      .text('Compliance Statement', 72, y);

    y += 25;

    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor('#334155')
      .text(
        'This certificate confirms that the personally identifiable information (PII) ' +
        'associated with the above token has been cryptographically erased from the ' +
        'Zero-Trust Privacy Gateway vault. The original data has been overwritten with ' +
        'a tombstone marker and the record has been marked as deleted with a timestamp. ' +
        'This erasure is compliant with GDPR Article 17 (Right to Erasure) and ' +
        'CCPA Section 1798.105 (Right to Delete).',
        72,
        y,
        { width: pageWidth, lineGap: 4 }
      );

    y += 90;

    // ---- Digital Signature ----
    doc
      .font('Helvetica-Bold')
      .fontSize(14)
      .fillColor('#0F172A')
      .text('Digital Signature (RSA-SHA256)', 72, y);

    y += 25;

    doc
      .rect(72, y, pageWidth, 60)
      .fillAndStroke('#F8FAFC', '#E2E8F0');

    doc
      .font('Courier')
      .fontSize(7)
      .fillColor('#475569')
      .text(signature, 82, y + 8, {
        width: pageWidth - 20,
        lineGap: 2,
      });

    y += 80;

    // ---- HMAC Hash ----
    const hmacHash = computeHmacHash(event.hmacKey);

    doc
      .font('Helvetica-Bold')
      .fontSize(10)
      .fillColor('#475569')
      .text('HMAC Key Hash (SHA-256):', 72, y);

    y += 18;

    doc
      .font('Courier')
      .fontSize(8)
      .fillColor('#64748B')
      .text(hmacHash, 72, y);

    y += 30;

    // ---- Footer ----
    doc
      .moveTo(72, y)
      .lineTo(72 + pageWidth, y)
      .strokeColor('#E2E8F0')
      .stroke();

    y += 15;

    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#94A3B8')
      .text(
        'This document was automatically generated by the Zero-Trust Privacy Gateway. ' +
        'The digital signature can be verified against the gateway\'s public key. ' +
        'This certificate is immutable and stored in the erasure_certificates ledger.',
        72,
        y,
        { width: pageWidth, lineGap: 3 }
      );

    doc.end();
  });
}
