import React, { useEffect, useState } from 'react';
import { contentCalendarEnabled } from '../phase2Flags';
import { pullContentReviews, markContentReviewed, type ContentReview } from '../services/portal';

/**
 * contentCalendarV1 Stage 5 — "Needs my attention".
 * Lists content posts a client approved, asked to change, or edited, so the team acts
 * fast. Read-only feed; "Reviewed" clears an item. Renders nothing when the flag is OFF
 * or there is nothing waiting, so it is safe to always mount.
 */
export default function NeedsAttentionPanel() {
  const [items, setItems] = useState<ContentReview[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!contentCalendarEnabled()) return;
    pullContentReviews().then(setItems).catch(() => { /* ignore */ });
  }, []);

  if (!contentCalendarEnabled() || items.length === 0) return null;

  const verb = (c: ContentReview['cact']) => (c === 'approve' ? 'approved' : c === 'change' ? 'requested a change on' : 'edited the ' );
  const review = async (id: string) => { setItems((xs) => xs.filter((x) => x.id !== id)); markContentReviewed([id]).catch(() => { /* ignore */ }); };
  const reviewAll = async () => { const ids = items.map((i) => i.id); setBusy(true); setItems([]); try { await markContentReviewed(ids); } catch { /* ignore */ } setBusy(false); };
  const when = (t: number) => { const d = new Date(t); return isNaN(d.getTime()) ? '' : d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); };

  return (
    <div className="mb-4 rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-zinc-800 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5" style={{ background: '#001d21' }}>
        <div className="flex items-center gap-2 text-[13px] font-extrabold" style={{ color: '#faf6ed' }}>
          <span>🔔 Needs my attention</span>
          <span className="px-1.5 py-0.5 rounded-md text-[11px]" style={{ background: '#fcb632', color: '#001d21' }}>{items.length}</span>
        </div>
        <button type="button" onClick={reviewAll} disabled={busy} className="text-[11px] font-bold px-2 py-1 rounded-md hover:opacity-80 disabled:opacity-40" style={{ color: '#faf6ed' }}>Clear all</button>
      </div>
      <ul className="divide-y divide-black/5 dark:divide-white/5 max-h-72 overflow-y-auto">
        {items.map((it) => (
          <li key={it.id} className="flex items-start gap-3 px-4 py-2.5">
            <div className="min-w-0 flex-1 text-sm text-[#001d21] dark:text-[#faf6ed]">
              <span className="font-bold">{it.by || 'Client'}</span>{' '}
              <span className="text-[#5b7175] dark:text-slate-400">{verb(it.cact)}{it.cact === 'edit' ? `${it.field || 'script'} of` : ''}</span>{' '}
              <span className="font-semibold">“{it.topic || 'a post'}”</span>
              {it.format ? <span className="ml-1 text-[11px] text-[#5b7175] dark:text-slate-400">({it.format})</span> : null}
              {it.cact === 'change' && it.comment ? <div className="text-[12px] text-rose-600 mt-0.5">“{it.comment}”</div> : null}
              <div className="text-[11px] text-[#5b7175] dark:text-slate-400 mt-0.5">{when(it.at)}</div>
            </div>
            <button type="button" onClick={() => review(it.id)} className="shrink-0 text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-black/5 dark:bg-white/10 text-[#001d21] dark:text-[#faf6ed] hover:opacity-80">Reviewed</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
