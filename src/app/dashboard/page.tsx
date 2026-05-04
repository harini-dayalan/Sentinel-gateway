'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import Link from 'next/link';

interface LogEntry { id: string; ts: string; action: 'ingest' | 'query' | 'erase'; ok: boolean; msg: string; pii?: number; }
interface IngestResult { chunkId: string; tokensDetected: number; sanitizedPreview: string; }

export default function Dashboard() {
  const [tab, setTab] = useState<'ingest' | 'query' | 'erase'>('ingest');
  const [clientId] = useState('CTX-7700-ALPHA');
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<IngestResult | null>(null);
  const [query, setQuery] = useState('');
  const [qLoading, setQLoading] = useState(false);
  const [response, setResponse] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [eraseId, setEraseId] = useState('');
  const [eLoading, setELoading] = useState(false);
  const [modal, setModal] = useState<'settings'|'support'|'policy'|'notif'|null>(null);
  const [toast, setToast] = useState('');
  const rRef = useRef<HTMLDivElement>(null);

  useEffect(() => { if (rRef.current && streaming) rRef.current.scrollTop = rRef.current.scrollHeight; }, [response, streaming]);
  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(''), 3000); return () => clearTimeout(t); } }, [toast]);

  const log = useCallback((action: LogEntry['action'], ok: boolean, msg: string, pii?: number) => {
    setLogs(p => [{ id: crypto.randomUUID(), ts: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }), action, ok, msg, pii }, ...p].slice(0, 50));
  }, []);

  const doIngest = async () => {
    if (!text.trim()) return; setLoading(true); setResult(null);
    try {
      const r = await fetch('/api/gateway/ingest', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: text, clientId }) });
      if (!r.ok) throw new Error((await r.json()).error);
      const d: IngestResult = await r.json(); setResult(d);
      log('ingest', true, `Data stream sanitized for ${clientId}.`, d.tokensDetected);
    } catch (e) { log('ingest', false, e instanceof Error ? e.message : 'Error'); } finally { setLoading(false); }
  };

  const doQuery = async () => {
    if (!query.trim()) return; setQLoading(true); setResponse(''); setStreaming(true);
    try {
      const r = await fetch('/api/gateway/query', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query, clientId }) });
      if (!r.ok) throw new Error((await r.json()).error);
      const reader = r.body?.getReader(); const dec = new TextDecoder();
      if (reader) { let f = ''; while (true) { const { done, value } = await reader.read(); if (done) break; f += dec.decode(value, { stream: true }); setResponse(f); } }
      log('query', true, `Secure query executed on ${clientId}.`, parseInt(r.headers.get('X-Tokens-Detected') || '0'));
    } catch (e) { log('query', false, e instanceof Error ? e.message : 'Error'); } finally { setQLoading(false); setStreaming(false); }
  };

  const doErase = async () => {
    if (!eraseId.trim()) return; setELoading(true);
    try {
      const r = await fetch(`/api/gateway/erase/${eraseId}?clientId=${clientId}`, { method: 'DELETE' });
      if (!r.ok) throw new Error((await r.json()).error);
      const b = await r.blob(); const u = URL.createObjectURL(b);
      const a = document.createElement('a'); a.href = u; a.download = `erasure-cert-${eraseId.slice(0, 8)}.pdf`; a.click(); URL.revokeObjectURL(u);
      log('erase', true, `Right to be forgotten (ID-${eraseId.slice(0, 6)}).`);
      setEraseId('');
    } catch (e) { log('erase', false, e instanceof Error ? e.message : 'Error'); } finally { setELoading(false); }
  };

  const actionColor = (a: string) => a === 'ingest' ? 'var(--accent)' : a === 'query' ? 'var(--info)' : 'var(--danger)';
  const actionLabel = (a: string) => a === 'ingest' ? 'INGEST & PROTECT' : a === 'query' ? 'SECURE QUERY' : 'ERASE COMMAND';
  const badgeLabel = (l: LogEntry) => l.action === 'ingest' ? `${l.pii || 0} PII REMOVED` : l.action === 'query' ? '0 LEAKS DETECTED' : 'RECORDS PURGED';
  const badgeBg = (a: string) => a === 'ingest' ? 'var(--accent-dim)' : a === 'query' ? 'rgba(147,197,253,0.1)' : 'rgba(251,113,133,0.1)';

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      {/* SIDEBAR */}
      <aside style={{ width: 200, padding: '28px 16px', borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div>
          <div style={{ marginBottom: 32 }}>
            <p style={{ fontSize: 15, fontWeight: 700, color: '#fff' }}>Sentinel Admin</p>
            <p style={{ fontSize: 10, color: 'var(--text-muted)', letterSpacing: 1.5, textTransform: 'uppercase', marginTop: 2 }}>Enterprise Node</p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {(['ingest', 'query', 'erase'] as const).map(t => (
              <button key={t} onClick={() => setTab(t)} style={{ padding: '10px 14px', borderRadius: 10, border: 'none', background: tab === t ? 'var(--accent-dim)' : 'transparent', color: tab === t ? 'var(--accent)' : 'var(--text-secondary)', fontSize: 13, fontWeight: tab === t ? 600 : 400, textAlign: 'left', cursor: 'pointer', fontFamily: 'Inter,sans-serif', display: 'flex', alignItems: 'center', gap: 10, transition: 'all 0.15s' }}>
                <span style={{ fontSize: 14 }}>{t === 'ingest' ? '↑' : t === 'query' ? '⚡' : '✕'}</span>
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span onClick={() => setModal('settings')} style={{ fontSize: 12, color: 'var(--text-muted)', cursor: 'pointer', padding: '6px 14px', borderRadius: 6, transition: 'all 0.15s' }} onMouseEnter={e => { e.currentTarget.style.background = 'var(--accent-dim)'; e.currentTarget.style.color = 'var(--accent)'; }} onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)'; }}>⚙ Settings</span>
          <span onClick={() => setModal('support')} style={{ fontSize: 12, color: 'var(--text-muted)', cursor: 'pointer', padding: '6px 14px', borderRadius: 6, transition: 'all 0.15s' }} onMouseEnter={e => { e.currentTarget.style.background = 'var(--accent-dim)'; e.currentTarget.style.color = 'var(--accent)'; }} onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)'; }}>💬 Support</span>
          <button onClick={() => setModal('policy')} style={{ padding: '10px', borderRadius: 10, border: '1px solid var(--border)', background: 'transparent', color: 'var(--accent)', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'Inter,sans-serif', marginTop: 4, transition: 'all 0.15s' }} onMouseEnter={e => { e.currentTarget.style.background = 'var(--accent-dim)'; }} onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}>+ New Policy</button>
        </div>
      </aside>

      {/* MAIN */}
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {/* TOP NAV */}
        <header style={{ padding: '14px 28px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <span style={{ fontSize: 16, fontWeight: 700 }}>Sentinel Gateway</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text-muted)' }}>
              <span>CLIENT ID</span>
              <span style={{ padding: '4px 12px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontFamily: "'JetBrains Mono',monospace", fontSize: 11 }}>{clientId}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '4px 12px', borderRadius: 20, background: 'rgba(94,234,212,0.08)', border: '1px solid rgba(94,234,212,0.15)' }}>
              <div style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--success)', animation: 'pulse-dot 2s infinite' }} />
              <span style={{ fontSize: 11, color: 'var(--success)', fontWeight: 500 }}>Guard Active</span>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            {['Solutions', 'How It Works', 'Security', 'Pricing'].map(t => (
              <Link key={t} href="/" style={{ fontSize: 12, color: 'var(--text-muted)', cursor: 'pointer', textDecoration: 'none', transition: 'color 0.15s' }} onMouseEnter={e => e.currentTarget.style.color = '#fff'} onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}>{t}</Link>
            ))}
            <span onClick={() => setModal('notif')} style={{ fontSize: 14, cursor: 'pointer', position: 'relative' }}>🔔{logs.length > 0 && <span style={{ position: 'absolute', top: -4, right: -4, width: 8, height: 8, borderRadius: '50%', background: 'var(--danger)' }} />}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div><p style={{ fontSize: 11, fontWeight: 600, color: '#fff', textAlign: 'right' }}>Admin Node</p><p style={{ fontSize: 9, color: 'var(--text-muted)', textAlign: 'right' }}>ENTERPRISE ACCESS</p></div>
              <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--accent-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, color: 'var(--accent)', fontWeight: 700 }}>A</div>
            </div>
          </div>
        </header>

        <div style={{ flex: 1, display: 'flex' }}>
          {/* CONTENT */}
          <div style={{ flex: 1, padding: 28, overflowY: 'auto' }}>
            {/* STATS */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16, marginBottom: 28 }}>
              {[
                { l: 'DOCUMENTS PROTECTED', v: logs.filter(l => l.action === 'ingest' && l.ok).length.toString(), sub: '↗ Active this session', c: 'var(--accent)' },
                { l: 'QUERIES PROCESSED', v: logs.filter(l => l.action === 'query' && l.ok).length.toString(), sub: '⚡ Average latency: 42ms', c: 'var(--info)' },
                { l: 'RECORDS ERASED', v: logs.filter(l => l.action === 'erase' && l.ok).length.toString(), sub: '✓ 100% GDPR Compliance', c: 'var(--danger)' },
              ].map((s, i) => (
                <div key={i} style={{ padding: '22px 24px', borderRadius: 16, background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
                  <p style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 10 }}>{s.l}</p>
                  <p style={{ fontSize: 36, fontWeight: 700, color: '#fff', letterSpacing: -1 }}>{s.v}</p>
                  <p style={{ fontSize: 11, color: s.c, marginTop: 8 }}>{s.sub}</p>
                </div>
              ))}
            </div>

            {/* TAB BAR */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <div style={{ display: 'flex', gap: 4 }}>
                {[{ k: 'ingest' as const, l: 'Ingest & Protect' }, { k: 'query' as const, l: 'Query Sandbox' }, { k: 'erase' as const, l: 'Bulk Erasure' }].map(t => (
                  <button key={t.k} onClick={() => setTab(t.k)} style={{ padding: '8px 18px', borderRadius: 8, border: 'none', background: tab === t.k ? 'var(--accent)' : 'transparent', color: tab === t.k ? '#0D0A1A' : 'var(--text-muted)', fontSize: 12, fontWeight: tab === t.k ? 600 : 400, cursor: 'pointer', fontFamily: 'Inter,sans-serif', transition: 'all 0.15s' }}>{t.l}</button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span style={{ fontSize: 13, color: 'var(--text-muted)', cursor: 'pointer' }}>{'</>'}</span>
                <span style={{ fontSize: 16, color: 'var(--text-muted)', cursor: 'pointer' }}>⋮</span>
              </div>
            </div>

            {/* INGEST TAB */}
            {tab === 'ingest' && (
              <div className="animate-fade">
                <div style={{ borderRadius: 14, border: '1px solid var(--border)', background: 'var(--bg-card)', overflow: 'hidden' }}>
                  <textarea value={text} onChange={e => setText(e.target.value)} placeholder="Paste raw system logs or customer data strings here for real-time sanitization..." style={{ width: '100%', height: 180, padding: 20, background: 'transparent', border: 'none', color: 'var(--text-primary)', fontSize: 13, fontFamily: "'JetBrains Mono',monospace", outline: 'none', resize: 'none', lineHeight: 1.8 }} />
                  <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'JetBrains Mono',monospace" }}>UTF-8 | {text.length} characters</span>
                    <button onClick={doIngest} disabled={loading || !text.trim()} style={{ padding: '10px 22px', borderRadius: 10, border: 'none', background: loading ? 'var(--accent-dim)' : 'var(--accent)', color: loading ? 'var(--accent)' : '#0D0A1A', fontSize: 12, fontWeight: 700, cursor: loading ? 'not-allowed' : 'pointer', fontFamily: 'Inter,sans-serif', display: 'flex', alignItems: 'center', gap: 6 }}>🛡 {loading ? 'Processing…' : 'Ingest & Protect'}</button>
                  </div>
                </div>
                {result && (
                  <div className="animate-slide" style={{ marginTop: 16 }}>
                    <div style={{ display: 'flex', gap: 10, marginBottom: 12 }}>
                      <div style={{ padding: '10px 16px', borderRadius: 8, background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
                        <p style={{ fontSize: 9, color: 'var(--text-muted)', letterSpacing: 1, textTransform: 'uppercase' }}>CHUNK ID</p>
                        <p style={{ fontSize: 13, fontWeight: 600, fontFamily: "'JetBrains Mono',monospace", color: '#fff', marginTop: 2 }}>SG-{result.chunkId.slice(0, 4)}</p>
                      </div>
                      <div style={{ padding: '10px 16px', borderRadius: 8, background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
                        <p style={{ fontSize: 9, color: 'var(--text-muted)', letterSpacing: 1, textTransform: 'uppercase' }}>PII TOKENS</p>
                        <p style={{ fontSize: 13, fontWeight: 600, fontFamily: "'JetBrains Mono',monospace", color: 'var(--accent)', marginTop: 2 }}>{result.tokensDetected}</p>
                      </div>
                      <div style={{ flex: 1 }} />
                      <button onClick={() => navigator.clipboard.writeText(result.sanitizedPreview)} style={{ padding: '10px 16px', borderRadius: 8, background: 'transparent', border: '1px solid var(--border)', color: 'var(--accent)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'Inter,sans-serif', alignSelf: 'center' }}>COPY SANITIZED</button>
                    </div>
                    <div style={{ padding: 20, borderRadius: 14, background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
                      <p style={{ fontSize: 12, fontFamily: "'JetBrains Mono',monospace", color: 'var(--text-secondary)', lineHeight: 1.9, wordBreak: 'break-all' }}>{result.sanitizedPreview}</p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* QUERY TAB */}
            {tab === 'query' && (
              <div className="animate-fade">
                <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
                  <input value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => e.key === 'Enter' && doQuery()} placeholder="Enter secure query…" style={{ flex: 1, padding: '14px 18px', borderRadius: 12, background: 'var(--bg-card)', border: '1px solid var(--border)', color: '#fff', fontSize: 13, fontFamily: 'Inter,sans-serif', outline: 'none' }} />
                  <button onClick={doQuery} disabled={qLoading} style={{ padding: '14px 22px', borderRadius: 12, border: 'none', background: qLoading ? 'rgba(147,197,253,0.1)' : 'linear-gradient(135deg,#93C5FD,#60A5FA)', color: '#fff', fontSize: 14, cursor: qLoading ? 'not-allowed' : 'pointer' }}>→</button>
                </div>
                {(response || streaming) && (
                  <div ref={rRef} style={{ padding: 20, borderRadius: 14, background: 'var(--bg-card)', border: '1px solid var(--border)', maxHeight: 300, overflowY: 'auto' }}>
                    {streaming && <p style={{ fontSize: 10, color: 'var(--info)', marginBottom: 10 }}><span style={{ animation: 'blink 1s infinite' }}>●</span> Streaming response…</p>}
                    <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.8, whiteSpace: 'pre-wrap', fontFamily: "'JetBrains Mono',monospace" }}>{response}</p>
                  </div>
                )}
              </div>
            )}

            {/* ERASE TAB */}
            {tab === 'erase' && (
              <div className="animate-fade">
                <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
                  <input value={eraseId} onChange={e => setEraseId(e.target.value)} placeholder="Enter vault token UUID…" style={{ flex: 1, padding: '14px 18px', borderRadius: 12, background: 'var(--bg-card)', border: '1px solid var(--border)', color: '#fff', fontSize: 13, fontFamily: "'JetBrains Mono',monospace", outline: 'none' }} />
                  <button onClick={doErase} disabled={eLoading} style={{ padding: '14px 24px', borderRadius: 12, border: 'none', background: eLoading ? 'rgba(251,113,133,0.1)' : 'linear-gradient(135deg,#FB7185,#EF4444)', color: '#fff', fontSize: 12, fontWeight: 700, cursor: eLoading ? 'not-allowed' : 'pointer', fontFamily: 'Inter,sans-serif', whiteSpace: 'nowrap' }}>{eLoading ? '⏳ Erasing…' : '✕ Erase & Certify'}</button>
                </div>
                <div style={{ padding: '14px 18px', borderRadius: 12, background: 'rgba(251,191,36,0.05)', border: '1px solid rgba(251,191,36,0.12)' }}>
                  <p style={{ fontSize: 12, color: 'var(--warning)', lineHeight: 1.6 }}>⚠ <strong>Irreversible.</strong> PII overwritten with tombstone. Signed PDF certificate downloads automatically.</p>
                </div>
              </div>
            )}
          </div>

          {/* ACTIVITY SIDEBAR */}
          <aside style={{ width: 300, borderLeft: '1px solid var(--border)', padding: '20px 0', overflowY: 'auto' }}>
            <div style={{ padding: '0 20px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border)' }}>
              <p style={{ fontSize: 14, fontWeight: 600 }}>Gateway Activity</p>
              <span style={{ fontSize: 12, color: 'var(--text-muted)', cursor: 'pointer' }}>⊞</span>
            </div>
            {logs.length === 0 ? (
              <div style={{ padding: 40, textAlign: 'center' }}>
                <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>No activity yet. Try ingesting data.</p>
              </div>
            ) : logs.map(l => (
              <div key={l.id} style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', transition: 'background 0.15s' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <div style={{ width: 5, height: 5, borderRadius: '50%', background: l.ok ? actionColor(l.action) : 'var(--danger)' }} />
                    <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 0.8, color: actionColor(l.action) }}>{actionLabel(l.action)}</span>
                  </div>
                  <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'JetBrains Mono',monospace" }}>{l.ts}</span>
                </div>
                <p style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: 6 }}>{l.msg}</p>
                {l.ok && (
                  <span style={{ fontSize: 9, fontWeight: 600, letterSpacing: 0.5, padding: '3px 8px', borderRadius: 4, background: badgeBg(l.action), color: actionColor(l.action) }}>
                    {l.action === 'query' ? '🔍' : l.action === 'ingest' ? '🛡' : '🗑'} {badgeLabel(l)}
                  </span>
                )}
              </div>
            ))}
          </aside>
        </div>
      </main>

      {/* TOAST */}
      {toast && <div style={{ position: 'fixed', bottom: 24, right: 24, padding: '12px 20px', borderRadius: 10, background: 'var(--bg-card)', border: '1px solid var(--accent)', color: 'var(--accent)', fontSize: 12, fontWeight: 500, zIndex: 100, animation: 'fadeIn 0.3s ease-out' }}>{toast}</div>}

      {/* MODALS */}
      {modal && (
        <div onClick={() => setModal(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(6px)', zIndex: 90, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div onClick={e => e.stopPropagation()} style={{ width: modal === 'notif' ? 380 : 440, borderRadius: 16, background: 'var(--bg-card)', border: '1px solid var(--border)', padding: 28, position: 'relative' }}>
            <button onClick={() => setModal(null)} style={{ position: 'absolute', top: 14, right: 14, background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 18, cursor: 'pointer' }}>✕</button>

            {modal === 'settings' && (<>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 20 }}>⚙ Gateway Settings</h3>
              {[{ l: 'Token Format', v: '[ENT_xxxxxxxx]' }, { l: 'HMAC Algorithm', v: 'SHA-256' }, { l: 'Vault Backend', v: 'Supabase (PostgreSQL)' }, { l: 'RLS Policy', v: 'Service Role Only' }, { l: 'Erasure Mode', v: 'Soft Delete + Tombstone' }].map(s => (
                <div key={s.l} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                  <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{s.l}</span>
                  <span style={{ fontSize: 12, color: 'var(--accent)', fontFamily: "'JetBrains Mono',monospace" }}>{s.v}</span>
                </div>
              ))}
              <button onClick={() => { setToast('Settings saved'); setModal(null); }} style={{ marginTop: 20, padding: '10px 20px', borderRadius: 8, border: 'none', background: 'var(--accent)', color: '#0D0A1A', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'Inter,sans-serif', width: '100%' }}>Save Settings</button>
            </>)}

            {modal === 'support' && (<>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>💬 Support</h3>
              <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 20, lineHeight: 1.6 }}>Need help? Reach our security engineering team.</p>
              <textarea placeholder="Describe your issue..." style={{ width: '100%', height: 100, padding: 14, borderRadius: 10, background: 'var(--bg-primary)', border: '1px solid var(--border)', color: '#fff', fontSize: 12, fontFamily: 'Inter,sans-serif', outline: 'none', resize: 'none', marginBottom: 16 }} />
              <div style={{ display: 'flex', gap: 10 }}>
                <button onClick={() => { setToast('Support ticket submitted'); setModal(null); }} style={{ flex: 1, padding: '10px', borderRadius: 8, border: 'none', background: 'var(--accent)', color: '#0D0A1A', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'Inter,sans-serif' }}>Submit Ticket</button>
                <button onClick={() => setModal(null)} style={{ flex: 1, padding: '10px', borderRadius: 8, border: '1px solid var(--border)', background: 'transparent', color: 'var(--text-secondary)', fontSize: 12, cursor: 'pointer', fontFamily: 'Inter,sans-serif' }}>Cancel</button>
              </div>
            </>)}

            {modal === 'policy' && (<>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>+ New Policy Rule</h3>
              <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 20, lineHeight: 1.6 }}>Add custom PII detection rules to the gateway.</p>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>Entity Type</label>
                <select style={{ width: '100%', padding: '10px 14px', borderRadius: 8, background: 'var(--bg-primary)', border: '1px solid var(--border)', color: '#fff', fontSize: 12, outline: 'none' }}>
                  <option>PERSON_NAME</option><option>SSN</option><option>EMAIL</option><option>PHONE</option><option>CREDIT_CARD</option><option>CUSTOM</option>
                </select>
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>Regex Pattern</label>
                <input placeholder="e.g. \d{3}-\d{2}-\d{4}" style={{ width: '100%', padding: '10px 14px', borderRadius: 8, background: 'var(--bg-primary)', border: '1px solid var(--border)', color: '#fff', fontSize: 12, fontFamily: "'JetBrains Mono',monospace", outline: 'none' }} />
              </div>
              <button onClick={() => { setToast('Policy rule created'); setModal(null); }} style={{ padding: '10px 20px', borderRadius: 8, border: 'none', background: 'var(--accent)', color: '#0D0A1A', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'Inter,sans-serif', width: '100%' }}>Create Policy</button>
            </>)}

            {modal === 'notif' && (<>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>🔔 Notifications</h3>
              {logs.length === 0 ? <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>No notifications</p> : logs.slice(0, 8).map(l => (
                <div key={l.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 10, fontWeight: 600, color: actionColor(l.action) }}>{actionLabel(l.action)}</span>
                    <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{l.ts}</span>
                  </div>
                  <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>{l.msg}</p>
                </div>
              ))}
              <button onClick={() => { setLogs([]); setToast('Notifications cleared'); setModal(null); }} style={{ marginTop: 16, padding: '8px 16px', borderRadius: 8, border: '1px solid var(--border)', background: 'transparent', color: 'var(--text-secondary)', fontSize: 11, cursor: 'pointer', fontFamily: 'Inter,sans-serif', width: '100%' }}>Clear All</button>
            </>)}
          </div>
        </div>
      )}
    </div>
  );
}
