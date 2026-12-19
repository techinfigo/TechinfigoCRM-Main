import React, { useEffect, useMemo, useState } from 'react';
import { db, auth } from '../../../firebase';
import { collection, getDocs, doc, updateDoc } from 'firebase/firestore';

// errorLogV1 — Super Admin "Error Log" screen (agency only; clients never see it).
// Reads users/{uid}/errorLogs, newest first, grouped by signature with a count, with
// filters (client / page / date / resolved) and a resolved toggle.

type Row = {
  id: string; page: string; action: string; message: string; stack?: string;
  role?: string; clientId?: string; device?: string; count?: number;
  firstAt?: number; lastAt?: number; resolved?: boolean; reported?: boolean; note?: string; screenshot?: string;
};
const ms = (v: unknown): number => { const t = v as { toMillis?: () => number } | number | undefined; if (!t) return 0; if (typeof t === 'number') return t; return typeof t.toMillis === 'function' ? t.toMillis() : 0; };
const fmt = (n: number) => (n ? new Date(n).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—');

export const ErrorLogSettingsView: React.FC = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [fClient, setFClient] = useState('');
  const [fPage, setFPage] = useState('');
  const [fDate, setFDate] = useState('');
  const [fResolved, setFResolved] = useState<'unresolved' | 'resolved' | 'all'>('unresolved');
  const [openId, setOpenId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const uid = auth.currentUser?.uid;
      if (!uid || !db) { setRows([]); setLoading(false); return; }
      const snap = await getDocs(collection(db, 'users', uid, 'errorLogs'));
      const list: Row[] = snap.docs.map((d) => { const x = d.data() as Record<string, unknown>; return { id: d.id, page: String(x.page || ''), action: String(x.action || ''), message: String(x.message || ''), stack: String(x.stack || ''), role: String(x.role || ''), clientId: String(x.clientId || ''), device: String(x.device || ''), count: Number(x.count || 1), firstAt: ms(x.firstAt), lastAt: ms(x.lastAt), resolved: !!x.resolved, reported: !!x.reported, note: String(x.note || ''), screenshot: String(x.screenshot || '') }; });
      list.sort((a, b) => (b.lastAt || 0) - (a.lastAt || 0));
      setRows(list);
    } catch { setRows([]); }
    setLoading(false);
  };
  useEffect(() => { void load(); }, []);

  const toggleResolved = async (r: Row) => {
    setRows((xs) => xs.map((x) => (x.id === r.id ? { ...x, resolved: !x.resolved } : x)));
    try { const uid = auth.currentUser?.uid; if (uid && db) await updateDoc(doc(db, 'users', uid, 'errorLogs', r.id), { resolved: !r.resolved }); } catch { /* ignore */ }
  };

  const clients = useMemo(() => Array.from(new Set(rows.map((r) => r.clientId).filter(Boolean))), [rows]);
  const pages = useMemo(() => Array.from(new Set(rows.map((r) => r.page).filter(Boolean))), [rows]);
  const filtered = rows.filter((r) =>
    (!fClient || r.clientId === fClient) &&
    (!fPage || r.page === fPage) &&
    (!fDate || (r.lastAt && new Date(r.lastAt).toISOString().slice(0, 10) === fDate)) &&
    (fResolved === 'all' || (fResolved === 'resolved' ? r.resolved : !r.resolved)),
  );
  const open = openId ? rows.find((r) => r.id === openId) : null;
  const selCls = 'rounded-lg border border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900 px-2 py-1.5 text-sm';

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-[#001d21] dark:text-[#faf6ed]">Error Log</h2>
        <p className="text-sm text-[#5b7175] dark:text-slate-400">App errors and user reports, caught inside the CRM. Clients never see this. Server errors are in Vercel.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select value={fResolved} onChange={(e) => setFResolved(e.target.value as 'unresolved' | 'resolved' | 'all')} className={selCls}>
          <option value="unresolved">Unresolved</option><option value="resolved">Resolved</option><option value="all">All</option>
        </select>
        <select value={fClient} onChange={(e) => setFClient(e.target.value)} className={selCls}><option value="">All clients</option>{clients.map((c) => <option key={c} value={c}>{c}</option>)}</select>
        <select value={fPage} onChange={(e) => setFPage(e.target.value)} className={selCls}><option value="">All pages</option>{pages.map((p) => <option key={p} value={p}>{p}</option>)}</select>
        <input type="date" value={fDate} onChange={(e) => setFDate(e.target.value)} className={selCls} />
        <button type="button" onClick={load} className="rounded-lg bg-black/5 dark:bg-white/10 px-3 py-1.5 text-sm font-bold text-[#001d21] dark:text-[#faf6ed]">Refresh</button>
      </div>

      {loading ? <p className="text-sm text-[#5b7175]">Loading…</p> : filtered.length === 0 ? (
        <p className="text-sm text-[#5b7175] dark:text-slate-400 rounded-xl border border-dashed border-black/10 dark:border-white/10 p-6 text-center">No errors here. 🎉</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-black/5 dark:border-white/10">
          <table className="min-w-full text-sm">
            <thead><tr className="text-left text-[11px] uppercase text-[#5b7175] dark:text-slate-400 bg-black/5 dark:bg-white/5">
              <th className="py-2 px-3">When</th><th className="py-2 px-3">Error</th><th className="py-2 px-3">Page</th><th className="py-2 px-3">Client</th><th className="py-2 px-3 text-center">×</th><th className="py-2 px-3"></th>
            </tr></thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-t border-black/5 dark:border-white/5 hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                  <td className="py-2 px-3 whitespace-nowrap text-[#5b7175] dark:text-slate-400">{fmt(r.lastAt || 0)}</td>
                  <td className="py-2 px-3">
                    <button type="button" onClick={() => setOpenId(r.id)} className="font-semibold text-[#001d21] dark:text-[#faf6ed] text-left hover:underline">{r.message || '(no message)'}</button>
                    {r.reported && <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-900">reported by user</span>}
                    {r.action && <div className="text-[11px] text-[#5b7175] dark:text-slate-400">{r.action}</div>}
                  </td>
                  <td className="py-2 px-3 whitespace-nowrap text-[#5b7175] dark:text-slate-400">{r.page || '—'}</td>
                  <td className="py-2 px-3 whitespace-nowrap text-[#5b7175] dark:text-slate-400">{r.clientId || '—'}</td>
                  <td className="py-2 px-3 text-center font-bold">{r.count || 1}</td>
                  <td className="py-2 px-3 whitespace-nowrap"><button type="button" onClick={() => toggleResolved(r)} className={`text-[11px] font-bold px-2 py-1 rounded-lg ${r.resolved ? 'bg-emerald-100 text-emerald-900' : 'bg-black/5 dark:bg-white/10 text-[#001d21] dark:text-[#faf6ed]'}`}>{r.resolved ? '✓ Resolved' : 'Mark resolved'}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setOpenId(null)}>
          <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl bg-white dark:bg-zinc-800 p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3"><h3 className="font-bold text-[#001d21] dark:text-[#faf6ed]">{open.message}</h3><button type="button" onClick={() => setOpenId(null)} className="w-8 h-8 grid place-items-center rounded-full bg-black/5 dark:bg-white/10">✕</button></div>
            <dl className="mt-3 text-sm space-y-1 text-[#5b7175] dark:text-slate-300">
              <div><b>Happened:</b> {open.count}× · first {fmt(open.firstAt || 0)} · last {fmt(open.lastAt || 0)}</div>
              <div><b>Page:</b> {open.page || '—'} · <b>Action:</b> {open.action || '—'}</div>
              <div><b>User role:</b> {open.role || '—'} · <b>Client:</b> {open.clientId || '—'}</div>
              <div className="break-all"><b>Device:</b> {open.device || '—'}</div>
              {open.note && <div><b>User note:</b> {open.note}</div>}
            </dl>
            {open.screenshot && <img src={open.screenshot} alt="report screenshot" className="mt-3 rounded-lg border border-black/10 max-h-64 w-auto" />}
            {open.stack && <pre className="mt-3 text-[11px] bg-black/5 dark:bg-white/5 rounded-lg p-2 overflow-auto max-h-48 whitespace-pre-wrap">{open.stack}</pre>}
          </div>
        </div>
      )}
    </div>
  );
};
