import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sentinel Gateway — Zero-Trust Privacy Engine",
  description: "Enterprise PII protection middleware for LLMs and RAG pipelines. Intercept, tokenize, vault, and erase sensitive data with cryptographic guarantees.",
  keywords: ["privacy", "PII", "enterprise AI", "zero-trust", "GDPR", "CCPA", "LLM guard"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body style={{ background: '#060A13', margin: 0 }}>
        {children}
      </body>
    </html>
  );
}
