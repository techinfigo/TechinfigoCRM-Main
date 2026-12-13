import React, { useEffect, useState } from 'react';
import { SettingsSectionCard } from '../SettingsSectionCard';
import { Bug, CheckCircle2, RotateCcw, Loader2, RefreshCw } from 'lucide-react';
import { getBugReports, addBugReport, setBugStatus, type BugReport } from '../../../services/portal';

const ago = (ms: number): string => {
  if (!ms) return '';
  const mins = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
};

export const BugInboxCard: React.FC = () => {
  const [bugs, setBugs] = useState<BugReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState<'open' | 'all'>('open');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await getBugReports();
      setBugs(r.bugs || []);
    } catch {
      setError('Could not load reports. Please try again.');
    }
    setLoading(false);
  };

  useEffect(() => { void load(); }, []);

  const toggle = async (b: BugReport) => {
    const next = b.status === 'fixed' ? 'open' : 'fixed';
    setBugs((list) => list.map((x) => (x.id === b.id ? { ...x, status: next } : x)));
    try { await setBugStatus(b.id, next); } catch { void load(); }
  };

  const add = async () => {
    const t = text.trim();
    if (!t) return;
    setAdding(true);
    try { await addBugReport(t); setText(''); await load(); } catch { setError('Could not save. Please try again.'); }
    setAdding(false);
  };

  const shown = filter === 'open' ? bugs.filter((b) => b.status !== 'fixed') : bugs;
  const openCount = bugs.filter((b) => b.status !== 'fixed').length;

  return (
    <SettingsSectionCard
      title="Bug Inbox"
      description="Problems reported by you or your clients — in one place, so nothing gets lost."
    >
      <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
        <div className="inline-flex rounded-lg bg-black/5 dark:bg-white/10 p-0.5">
          <button onClick={() => setFilter('open')} className={`text-xs font-bold px-3 py-1.5 rounded-md ${filter === 'open' ? 'bg-bg-base dark:bg-bg-muted shadow' : 'text-text-muted'}`}>Open ({openCount})</button>
          <button onClick={() => setFilter('all')} className={`text-xs font-bold px-3 py-1.5 rounded-md ${filter === 'all' ? 'bg-bg-base dark:bg-bg-muted shadow' : 'text-text-muted'}`}>All ({bugs.length})</button>
        </div>
        <button onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg bg-black/5 dark:bg-white/10 disabled:opacity-50">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      <div className="flex gap-2 mb-4">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a problem you noticed…" className="flex-1 rounded-lg border border-border-base dark:border-border-muted bg-bg-base dark:bg-bg-muted px-3 py-2 text-sm" />
        <button onClick={() => void add()} disabled={!text.trim() || adding} className="inline-flex items-center gap-1.5 text-sm font-bold px-3 py-2 rounded-lg bg-text-heading text-bg-base disabled:opacity-40">
          {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bug className="w-4 h-4" />} Add
        </button>
      </div>

      {error && <p className="text-sm text-red-500 mb-3">{error}</p>}

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-text-muted py-6 justify-center"><Loader2 className="w-4 h-4 animate-spin" /> Loading reports…</div>
      ) : shown.length === 0 ? (
        <p className="text-sm text-text-muted text-center py-6">{filter === 'open' ? 'No open problems 👍 All clear.' : 'No reports yet.'}</p>
      ) : (
        <div className="space-y-2">
          {shown.map((b) => (
            <div key={b.id} className={`rounded-xl border px-3.5 py-3 ${b.status === 'fixed' ? 'border-border-base dark:border-border-muted opacity-60' : 'border-amber-300/60 bg-amber-500/5'}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className={`text-sm text-text-primary ${b.status === 'fixed' ? 'line-through' : 'font-medium'}`}>{b.text}</p>
                  <p className="text-[11px] text-text-muted mt-1">{b.clientName || 'Unknown'} · {b.by || 'Client'} · {ago(b.at)}</p>
                </div>
                <button onClick={() => void toggle(b)} title={b.status === 'fixed' ? 'Mark as open' : 'Mark as fixed'} className={`shrink-0 inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-lg ${b.status === 'fixed' ? 'bg-black/5 dark:bg-white/10 text-text-muted' : 'bg-emerald-500/15 text-emerald-600'}`}>
                  {b.status === 'fixed' ? <><RotateCcw className="w-3.5 h-3.5" /> Reopen</> : <><CheckCircle2 className="w-3.5 h-3.5" /> Fixed</>}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </SettingsSectionCard>
  );
};
