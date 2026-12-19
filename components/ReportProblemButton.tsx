import React, { useState } from 'react';
import { errorLogEnabled } from '../phase2Flags';
import { logError } from '../services/errorLog';

/**
 * errorLogV1 Stage 3 — "Report a problem" button, on every screen (agency CRM).
 * The user writes one line; a screenshot of the current page + page/user/time are
 * attached automatically and land in the SAME Error Log (marked "reported by user").
 * Renders nothing when the flag is OFF.
 */
export default function ReportProblemButton() {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  if (!errorLogEnabled()) return null;

  const submit = async () => {
    setBusy(true);
    let screenshot = '';
    try {
      const h2c = (await import('html2canvas')).default;
      const canvas = await h2c(document.body, { scale: 0.5, logging: false, useCORS: true, backgroundColor: '#ffffff' });
      screenshot = canvas.toDataURL('image/jpeg', 0.6);
      if (screenshot.length > 880000) screenshot = canvas.toDataURL('image/jpeg', 0.3);
      if (screenshot.length > 880000) screenshot = ''; // too big — send without it
    } catch { /* screenshot is best-effort */ }
    try { logError({ reported: true, action: 'user report', message: note.trim() || 'Problem reported', note: note.trim(), page: location.hash || location.pathname, screenshot }); } catch { /* ignore */ }
    setBusy(false); setSent(true);
    setTimeout(() => { setOpen(false); setSent(false); setNote(''); }, 1600);
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} title="Report a problem" className="fixed bottom-4 right-4 z-40 flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-bold shadow-lg" style={{ background: '#001d21', color: '#faf6ed' }}>
        <span>🛟</span><span className="hidden sm:inline">Report a problem</span>
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => !busy && setOpen(false)}>
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-zinc-800 p-5" onClick={(e) => e.stopPropagation()}>
            {sent ? (
              <div className="text-center py-4"><div className="text-3xl mb-2">✅</div><p className="font-bold text-[#001d21] dark:text-[#faf6ed]">Thanks, we&rsquo;ve got it.</p></div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-3 mb-1"><h3 className="font-bold text-[#001d21] dark:text-[#faf6ed]">Report a problem</h3><button type="button" onClick={() => setOpen(false)} className="w-7 h-7 grid place-items-center rounded-full bg-black/5 dark:bg-white/10">✕</button></div>
                <p className="text-[12px] text-[#5b7175] dark:text-slate-400 mb-3">Tell us what went wrong — a screenshot of this screen is attached automatically.</p>
                <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="e.g. Save button not working on this page" className="w-full rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-[#001d21] dark:text-[#faf6ed] outline-none" />
                <div className="mt-3 flex justify-end gap-2">
                  <button type="button" onClick={() => setOpen(false)} className="rounded-xl bg-black/5 dark:bg-white/10 text-sm font-bold px-4 py-2.5 text-[#001d21] dark:text-[#faf6ed]">Cancel</button>
                  <button type="button" disabled={busy || !note.trim()} onClick={submit} className="rounded-xl text-sm font-black px-5 py-2.5 disabled:opacity-40" style={{ background: '#fcb632', color: '#001d21' }}>{busy ? 'Sending…' : 'Send'}</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
