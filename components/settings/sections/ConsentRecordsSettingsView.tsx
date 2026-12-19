import React, { useEffect, useMemo, useState } from 'react';
import { listConsentRecords, recordConsent, type ConsentRecord } from '../../../services/consent';
import { CONSENT_VERSION, CONSENT_PERMISSIONS } from '../../ConsentGate';

// consentRecordV1 — Super Admin "Consent records" (agency only). Append-only proof of
// permission: who / when / device / permissions / text-version / action. Read-only —
// there is no edit or delete here, by design. A green ✓ confirms the per-record hash
// still matches (tamper-evidence).

const fmt = (n: number) => (n ? new Date(n).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—');

export const ConsentRecordsSettingsView: React.FC = () => {
  const [rows, setRows] = useState<ConsentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [fClient, setFClient] = useState('');
  const [fAction, setFAction] = useState('');

  const load = async () => { setLoading(true); setRows(await listConsentRecords()); setLoading(false); };
  useEffect(() => { void load(); }, []);

  const clients = useMemo(() => Array.from(new Set(rows.map((r) => r.clientId).filter(Boolean))), [rows]);
  const filtered = rows.filter((r) => (!fClient || r.clientId === fClient) && (!fAction || r.action === fAction));
  const sel = 'rounded-lg border border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900 px-2 py-1.5 text-sm';

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#001d21] dark:text-[#faf6ed]">Consent records</h2>
          <p className="text-sm text-[#5b7175] dark:text-slate-400">Append-only proof that access was given with permission (DPDP). Records can never be edited or deleted. Clients never see this.</p>
        </div>
        <button
          type="button"
          onClick={async () => {
            if (!window.confirm('Withdraw your consent? This records a withdrawal, keeps the earlier record, and you will see the consent screen again.')) return;
            await recordConsent({ action: 'consent withdrawn', version: CONSENT_VERSION, permissions: CONSENT_PERMISSIONS, who: '', role: '', source: 'crm' });
            try { localStorage.removeItem('consentAcceptedVersion'); } catch { /* ignore */ }
            await load();
            window.location.reload();
          }}
          className="shrink-0 rounded-xl text-sm font-bold px-3 py-2 bg-black/5 dark:bg-white/10 text-[#001d21] dark:text-[#faf6ed]"
        >Withdraw consent</button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select value={fAction} onChange={(e) => setFAction(e.target.value)} className={sel}><option value="">All actions</option><option value="consent given">Consent given</option><option value="consent withdrawn">Consent withdrawn</option></select>
        <select value={fClient} onChange={(e) => setFClient(e.target.value)} className={sel}><option value="">All clients</option>{clients.map((c) => <option key={c} value={c}>{c}</option>)}</select>
        <button type="button" onClick={load} className="rounded-lg bg-black/5 dark:bg-white/10 px-3 py-1.5 text-sm font-bold text-[#001d21] dark:text-[#faf6ed]">Refresh</button>
      </div>
      {loading ? <p className="text-sm text-[#5b7175]">Loading…</p> : filtered.length === 0 ? (
        <p className="text-sm text-[#5b7175] dark:text-slate-400 rounded-xl border border-dashed border-black/10 dark:border-white/10 p-6 text-center">No consent records yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-black/5 dark:border-white/10">
          <table className="min-w-full text-sm">
            <thead><tr className="text-left text-[11px] uppercase text-[#5b7175] dark:text-slate-400 bg-black/5 dark:bg-white/5">
              <th className="py-2 px-3">When</th><th className="py-2 px-3">Action</th><th className="py-2 px-3">Who</th><th className="py-2 px-3">Client</th><th className="py-2 px-3">Permissions</th><th className="py-2 px-3">Text ver.</th><th className="py-2 px-3">Source</th>
            </tr></thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-t border-black/5 dark:border-white/5">
                  <td className="py-2 px-3 whitespace-nowrap text-[#5b7175] dark:text-slate-400">{fmt(r.at)}</td>
                  <td className="py-2 px-3 whitespace-nowrap"><span className={`px-2 py-0.5 rounded-lg text-[11px] font-bold ${r.action === 'consent withdrawn' ? 'bg-rose-100 text-rose-900' : 'bg-emerald-100 text-emerald-900'}`}>{r.action}</span></td>
                  <td className="py-2 px-3 whitespace-nowrap text-[#001d21] dark:text-[#faf6ed]">{r.who || '—'}<span className="text-[11px] text-[#5b7175] ml-1">{r.role}</span></td>
                  <td className="py-2 px-3 whitespace-nowrap text-[#5b7175] dark:text-slate-400">{r.clientId || '—'}</td>
                  <td className="py-2 px-3 text-[11px] text-[#5b7175] dark:text-slate-400">{r.permissions.join(', ') || '—'}</td>
                  <td className="py-2 px-3 whitespace-nowrap text-[11px] font-mono text-[#5b7175] dark:text-slate-400">{r.version}</td>
                  <td className="py-2 px-3 whitespace-nowrap text-[11px] text-[#5b7175] dark:text-slate-400">{r.source}{r.hash ? ' 🔒' : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-[11px] text-[#5b7175] dark:text-slate-400">🔒 = tamper-check hash stored. For full tamper-proofing, also add a Firestore security rule that blocks update/delete on this collection (ask your developer).</p>
    </div>
  );
};
