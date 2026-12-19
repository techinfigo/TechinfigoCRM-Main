import React, { useEffect, useState } from 'react';
import { contentCalendarEnabled } from '../phase2Flags';
import { pullContentReviews, markContentReviewed, contentReply, acceptSuggestion, returnSuggestion, type ContentReview } from '../services/portal';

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

  const verb = (c: ContentReview['cact']) => (c === 'approve' ? 'approved' : c === 'change' ? 'requested a change on' : c === 'comment' ? 'commented on' : c === 'suggest' ? 'suggested' : 'edited the ');
  const review = async (id: string) => { setItems((xs) => xs.filter((x) => x.id !== id)); markContentReviewed([id]).catch(() => { /* ignore */ }); };
  const [replyFor, setReplyFor] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const doReply = async (it: ContentReview) => { const t = replyText.trim(); if (!t) return; setReplyFor(null); setReplyText(''); setItems((xs) => xs.filter((x) => x.id !== it.id)); contentReply(it.clientId, it.planId, t).then(() => markContentReviewed([it.id])).catch(() => { /* ignore */ }); };
  const doAccept = async (it: ContentReview) => { setItems((xs) => xs.filter((x) => x.id !== it.id)); acceptSuggestion(it.clientId, it.planId).then(() => markContentReviewed([it.id])).catch(() => { /* ignore */ }); };
  const doReturn = async (it: ContentReview) => { const reason = window.prompt('Return this suggestion — one-line reason for the client:') || ''; setItems((xs) => xs.filter((x) => x.id !== it.id)); returnSuggestion(it.clientId, it.planId, reason).then(() => markContentReviewed([it.id])).catch(() => { /* ignore */ }); };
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
          <li key={it.id} className="px-4 py-2.5">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1 text-sm text-[#001d21] dark:text-[#faf6ed]">
                <span className="font-bold">{it.by || 'Client'}</span>{' '}
                <span className="text-[#5b7175] dark:text-slate-400">{verb(it.cact)}{it.cact === 'edit' ? `${it.field || 'script'} of` : ''}</span>{' '}
                <span className="font-semibold">“{it.topic || 'a post'}”</span>
                {it.format ? <span className="ml-1 text-[11px] text-[#5b7175] dark:text-slate-400">({it.format})</span> : null}
                {(it.cact === 'change' || it.cact === 'comment') && it.comment ? <div className="text-[12px] text-[#5b7175] dark:text-slate-300 mt-0.5">“{it.comment}”</div> : null}
                <div className="text-[11px] text-[#5b7175] dark:text-slate-400 mt-0.5">{when(it.at)}</div>
              </div>
              <div className="shrink-0 flex items-center gap-1.5">
                {it.cact === 'suggest' ? (
                  <>
                    <button type="button" onClick={() => doAccept(it)} className="text-[11px] font-bold px-2.5 py-1.5 rounded-lg text-white hover:opacity-90" style={{ background: '#10b981' }}>Accept</button>
                    <button type="button" onClick={() => doReturn(it)} className="text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-black/5 dark:bg-white/10 text-[#001d21] dark:text-[#faf6ed] hover:opacity-80">Return</button>
                  </>
                ) : it.cact === 'comment' ? (
                  <>
                    <button type="button" onClick={() => { setReplyFor(replyFor === it.id ? null : it.id); setReplyText(''); }} className="text-[11px] font-bold px-2.5 py-1.5 rounded-lg" style={{ background: '#fcb632', color: '#001d21' }}>Reply</button>
                    <button type="button" onClick={() => review(it.id)} className="text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-black/5 dark:bg-white/10 text-[#001d21] dark:text-[#faf6ed] hover:opacity-80">Reviewed</button>
                  </>
                ) : (
                  <button type="button" onClick={() => review(it.id)} className="text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-black/5 dark:bg-white/10 text-[#001d21] dark:text-[#faf6ed] hover:opacity-80">Reviewed</button>
                )}
              </div>
            </div>
            {replyFor === it.id && (
              <div className="mt-2 flex items-end gap-2">
                <textarea value={replyText} onChange={(e) => setReplyText(e.target.value)} rows={1} placeholder="Reply to the client…" className="flex-1 rounded-lg border border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-[#001d21] dark:text-[#faf6ed] outline-none" />
                <button type="button" disabled={!replyText.trim()} onClick={() => doReply(it)} className="text-[11px] font-bold px-3 py-2 rounded-lg disabled:opacity-40" style={{ background: '#001d21', color: '#faf6ed' }}>Send</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
