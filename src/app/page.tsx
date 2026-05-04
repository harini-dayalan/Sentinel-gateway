'use client';
import Link from 'next/link';
import { useState } from 'react';

export default function LandingPage() {
  const [showDemo, setShowDemo] = useState(false);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-primary)' }}>
      {/* NAV */}
      <nav style={{ maxWidth: 960, margin: '0 auto', padding: '20px 32px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 50, background: 'rgba(13,10,26,0.9)', backdropFilter: 'blur(12px)' }}>
        <span style={{ fontSize: 18, fontWeight: 700, color: '#fff', letterSpacing: -0.5, cursor: 'pointer' }} onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>Sentinel Gateway</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
          {[
            { label: 'Solutions', target: 'demo' },
            { label: 'How It Works', target: 'how-it-works' },
            { label: 'Security', target: 'compliance' },
            { label: 'Pricing', target: 'cta' },
          ].map((t, i) => (
            <span key={t.label} onClick={() => scrollTo(t.target)} style={{ fontSize: 13, color: i === 0 ? '#fff' : 'var(--text-secondary)', textDecoration: i === 0 ? 'underline' : 'none', textUnderlineOffset: 4, cursor: 'pointer', transition: 'color 0.2s' }}
              onMouseEnter={e => (e.currentTarget.style.color = '#fff')} onMouseLeave={e => { if (i !== 0) e.currentTarget.style.color = 'var(--text-secondary)'; }}>{t.label}</span>
          ))}
          <div onClick={() => scrollTo('demo')} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 14px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg-card)', cursor: 'pointer' }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>🔍</span>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Search documentation...</span>
          </div>
          <Link href="/dashboard" style={{ padding: '8px 20px', borderRadius: 8, background: 'var(--accent)', color: '#0D0A1A', fontSize: 13, fontWeight: 600, textDecoration: 'none', transition: 'opacity 0.2s' }}>Get Started</Link>
        </div>
      </nav>

      {/* HERO */}
      <section style={{ textAlign: 'center', padding: '80px 32px 40px', maxWidth: 960, margin: '0 auto' }}>
        <h1 style={{ fontSize: 48, fontWeight: 700, letterSpacing: -1.5, lineHeight: 1.15 }}>
          Your AI doesn&apos;t need to{' '}<span style={{ color: 'var(--accent)' }}>see</span> your data
        </h1>
        <p style={{ fontSize: 15, color: 'var(--text-secondary)', maxWidth: 520, margin: '20px auto 32px', lineHeight: 1.7 }}>
          Zero-Trust Privacy Engine for Enterprise LLMs. Automatically redact, tokenize, and vault sensitive data before it reaches third-party models.
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
          <Link href="/dashboard" style={{ padding: '12px 28px', borderRadius: 10, background: 'var(--accent)', color: '#0D0A1A', fontSize: 14, fontWeight: 600, textDecoration: 'none' }}>Get Started</Link>
          <button onClick={() => setShowDemo(true)} style={{ padding: '12px 28px', borderRadius: 10, background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-secondary)', fontSize: 14, fontWeight: 500, cursor: 'pointer', fontFamily: 'Inter, sans-serif', transition: 'all 0.2s' }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.color = '#fff'; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-secondary)'; }}>Watch Demo</button>
        </div>
      </section>

      {/* DEMO TERMINAL */}
      <section id="demo" style={{ maxWidth: 820, margin: '0 auto', padding: '0 32px 60px' }}>
        <div style={{ borderRadius: 16, border: '1px solid var(--border)', background: 'var(--bg-card)', overflow: 'hidden' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
            <div style={{ padding: 28, borderRight: '1px solid var(--border)' }}>
              <p style={{ fontSize: 10, fontWeight: 600, color: 'var(--accent)', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--danger)' }}></span> INPUT_PROMPT_RAW
              </p>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', fontFamily: "'JetBrains Mono', monospace", lineHeight: 1.8 }}>
                &quot;Update the profile for user <span style={{ color: 'var(--danger)', background: 'rgba(251,113,133,0.12)', padding: '2px 6px', borderRadius: 4 }}>jane.doe@enterprise.com</span>. Their social security number is <span style={{ color: 'var(--danger)', background: 'rgba(251,113,133,0.12)', padding: '2px 6px', borderRadius: 4 }}>XXX-XX-9982</span>. Please summarize their last login logs.&quot;
              </p>
            </div>
            <div style={{ padding: 28 }}>
              <p style={{ fontSize: 10, fontWeight: 600, color: 'var(--success)', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--success)' }}></span> INPUT_PROMPT_SHIELDED
              </p>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', fontFamily: "'JetBrains Mono', monospace", lineHeight: 1.8 }}>
                &quot;Update the profile for user <span style={{ color: 'var(--accent)', background: 'var(--accent-dim)', padding: '2px 8px', borderRadius: 4, fontWeight: 500 }}>[ENT_EMAIL_772]</span>. Their social security number is <span style={{ color: 'var(--accent)', background: 'var(--accent-dim)', padding: '2px 8px', borderRadius: 4, fontWeight: 500 }}>[ENT_SSN_119]</span>. Please summarize their last login logs.&quot;
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* STATS */}
      <section id="stats" style={{ display: 'flex', justifyContent: 'center', gap: 64, padding: '0 32px 64px' }}>
        {[{ v: '99.7%', l: 'PII Detection Rate' }, { v: '< 50ms', l: 'Latency Overhead' }, { v: 'Zero', l: 'Data Leak Events' }].map(s => (
          <div key={s.l} style={{ textAlign: 'center' }}>
            <p style={{ fontSize: 28, fontWeight: 700, color: '#fff', letterSpacing: -0.5 }}>{s.v}</p>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{s.l}</p>
          </div>
        ))}
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" style={{ maxWidth: 960, margin: '0 auto', padding: '0 32px 64px' }}>
        <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-secondary)', marginBottom: 32 }}>Architected for <span style={{ color: 'var(--accent)' }}>Absolute Privacy</span></p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
          {[
            { n: '1. Intercept', icon: '⇌', d: 'Every LLM request is automatically routed through the Sentinel Gateway Proxy, requiring zero changes to your existing application code.' },
            { n: '2. Tokenize & Vault', icon: '🔒', d: 'Proprietary ML models identify 80+ PII entities. Data is swapped for deterministic tokens and stored in your private encryption vault.' },
            { n: '3. Re-Hydrate', icon: '↻', d: 'When the AI responds, Sentinel replaces tokens with original data before it hits the user interface. Seamless, private, and secure.' },
          ].map(f => (
            <div key={f.n} style={{ padding: 28, borderRadius: 16, background: 'var(--bg-card)', border: '1px solid var(--border)', transition: 'border-color 0.2s, transform 0.2s', cursor: 'pointer' }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(167,139,250,0.3)'; e.currentTarget.style.transform = 'translateY(-4px)'; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = 'translateY(0)'; }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--accent-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, marginBottom: 20 }}>{f.icon}</div>
              <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 10, color: '#fff' }}>{f.n}</h3>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7 }}>{f.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* COMPLIANCE */}
      <section id="compliance" style={{ maxWidth: 960, margin: '0 auto', padding: '0 32px 48px' }}>
        <div style={{ padding: '32px 36px', borderRadius: 16, background: 'var(--bg-card)', border: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <p style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 500, marginBottom: 4 }}>Compliance Ready</p>
            <p style={{ fontSize: 18, fontWeight: 600, color: '#fff' }}>Built for global regulatory standards</p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            {[{ t: 'GDPR', s: 'Article 17' }, { t: 'CCPA', s: '1798.105' }, { t: 'SOC2', s: 'Type II Certified' }].map(b => (
              <div key={b.t} style={{ padding: '14px 20px', borderRadius: 12, background: 'var(--accent-dim)', border: '1px solid var(--border)', textAlign: 'center', minWidth: 90, cursor: 'pointer', transition: 'border-color 0.2s' }}
                onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--accent)'} onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}>
                <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)' }}>{b.t}</p>
                <p style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>{b.s}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section id="cta" style={{ maxWidth: 960, margin: '0 auto', padding: '0 32px 64px' }}>
        <div style={{ padding: '48px 32px', borderRadius: 16, background: 'linear-gradient(135deg, rgba(167,139,250,0.15), rgba(167,139,250,0.05))', border: '1px solid var(--border)', textAlign: 'center' }}>
          <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 12 }}>Ready to secure your AI gateway?</h2>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 28 }}>Deploy in minutes, protect for a lifetime. Start your free enterprise trial today.</p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
            <Link href="/dashboard" style={{ padding: '12px 28px', borderRadius: 10, background: 'var(--accent)', color: '#0D0A1A', fontSize: 14, fontWeight: 600, textDecoration: 'none' }}>Create Free Account</Link>
            <button onClick={() => window.open('mailto:security@sentinel-gateway.io', '_blank')} style={{ padding: '12px 28px', borderRadius: 10, background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-secondary)', fontSize: 14, fontWeight: 500, cursor: 'pointer', fontFamily: 'Inter, sans-serif', transition: 'all 0.2s' }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.color = '#fff'; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-secondary)'; }}>Talk to Security Expert</button>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer style={{ maxWidth: 960, margin: '0 auto', padding: '40px 32px', borderTop: '1px solid var(--border)', display: 'grid', gridTemplateColumns: '1.5fr 1fr 1fr 1fr', gap: 32 }}>
        <div>
          <p style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>Sentinel Gateway</p>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6 }}>Protecting enterprise data at the edge of intelligence. The standard for LLM data privacy.</p>
        </div>
        {[
          { h: 'Product', links: [{ l: 'Documentation', href: '#demo' }, { l: 'API Reference', href: '#demo' }, { l: 'Integrations', href: '#how-it-works' }, { l: 'Enterprise FAQ', href: '#cta' }] },
          { h: 'Company', links: [{ l: 'Security Portal', href: '#compliance' }, { l: 'Privacy Policy', href: '#compliance' }, { l: 'Terms of Service', href: '#compliance' }, { l: 'Compliance Hub', href: '#compliance' }] },
        ].map(c => (
          <div key={c.h}>
            <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 12, color: '#fff' }}>{c.h}</p>
            {c.links.map(l => <a key={l.l} href={l.href} style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 8, cursor: 'pointer', textDecoration: 'none', transition: 'color 0.15s' }}
              onMouseEnter={e => e.currentTarget.style.color = 'var(--accent)'} onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}>{l.l}</a>)}
          </div>
        ))}
        <div>
          <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 12, color: '#fff' }}>Live Status</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--success)' }} />
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>All systems operational</span>
          </div>
        </div>
      </footer>

      {/* DEMO MODAL */}
      {showDemo && (
        <div onClick={() => setShowDemo(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div onClick={e => e.stopPropagation()} style={{ width: 640, borderRadius: 20, background: 'var(--bg-card)', border: '1px solid var(--border)', padding: 32, position: 'relative' }}>
            <button onClick={() => setShowDemo(false)} style={{ position: 'absolute', top: 16, right: 16, background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 20, cursor: 'pointer' }}>✕</button>
            <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>How Sentinel Works</h3>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 20, lineHeight: 1.6 }}>Watch how PII is intercepted and tokenized in real-time.</p>
            <div style={{ borderRadius: 12, background: 'var(--bg-primary)', border: '1px solid var(--border)', padding: 20 }}>
              <p style={{ fontSize: 11, color: 'var(--accent)', fontFamily: "'JetBrains Mono',monospace", marginBottom: 12 }}>$ sentinel-gateway --shield active</p>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: "'JetBrains Mono',monospace", lineHeight: 2 }}>
                → Scanning input: &quot;Send report to <span style={{ color: 'var(--danger)' }}>john@acme.com</span>&quot;<br/>
                → PII detected: EMAIL at position 20-34<br/>
                → HMAC token: <span style={{ color: 'var(--accent)' }}>[ENT_99e0e85a]</span><br/>
                → Vault stored: ✓ encrypted at rest<br/>
                → Output: &quot;Send report to <span style={{ color: 'var(--accent)' }}>[ENT_99e0e85a]</span>&quot;<br/>
                <span style={{ color: 'var(--success)' }}>✓ Zero PII leaked to LLM</span>
              </p>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 20 }}>
              <Link href="/dashboard" style={{ padding: '10px 24px', borderRadius: 10, background: 'var(--accent)', color: '#0D0A1A', fontSize: 13, fontWeight: 600, textDecoration: 'none' }}>Try it Now →</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
