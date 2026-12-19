import React, { useEffect, useState } from 'react';
import { consentRecordEnabled } from '../phase2Flags';

/**
 * consentRecordV1 Stage 1 — DPDP consent gate (agency CRM).
 * Shows on first login and again whenever the consent TEXT VERSION changes. The user
 * must Allow to continue. Placeholder wording — the lawyer-approved text replaces it in
 * Stage 5. Renders nothing when the flag is OFF. (Stage 2 sends the server record.)
 */

// Bump this string whenever the wording changes — it re-shows the popup to everyone and
// is stored on each consent record as proof of exactly what was agreed.
export const CONSENT_VERSION = 'v1-draft-2026-12';
export const CONSENT_PERMISSIONS = ['account', 'leads'];
const ACCEPT_KEY = 'consentAcceptedVersion';

export default function ConsentGate({ onAllow }: { onAllow?: (version: string) => void }) {
  const [accepted, setAccepted] = useState(true);
  const [full, setFull] = useState(false);

  useEffect(() => {
    if (!consentRecordEnabled()) { setAccepted(true); return; }
    try { setAccepted(localStorage.getItem(ACCEPT_KEY) === CONSENT_VERSION); } catch { setAccepted(false); }
  }, []);

  if (!consentRecordEnabled() || accepted) return null;

  const allow = () => {
    try { localStorage.setItem(ACCEPT_KEY, CONSENT_VERSION); } catch { /* ignore */ }
    onAllow?.(CONSENT_VERSION);
    setAccepted(true);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-zinc-800 p-6 shadow-2xl">
        <h2 className="text-xl font-black text-[#001d21] dark:text-[#faf6ed]">Your data &amp; permissions</h2>
        <p className="text-[11px] font-bold text-[#5b7175] dark:text-slate-400 mt-0.5">Consent version {CONSENT_VERSION}</p>
        <div className="mt-3 text-sm text-[#001d21] dark:text-slate-200 space-y-2">
          <p>Techinfigo manages your business&rsquo;s leads inside this CRM. We use your account and lead data <b>only</b> to run your CRM and capture &amp; manage <b>your</b> leads.</p>
          <p>Your data belongs to you. We <b>never</b> sell it or share it with anyone else. You can withdraw consent anytime.</p>
          {full && (
            <div className="rounded-xl bg-black/5 dark:bg-white/5 p-3 text-[13px] text-[#5b7175] dark:text-slate-300 space-y-1">
              <p><b>What we access:</b> your CRM account data and the leads you or your sources add.</p>
              <p><b>What we do NOT do:</b> read your personal chats, contacts or media; sell or share your data.</p>
              <p><b>Lead Catcher app:</b> reads only call &amp; notification events to catch new leads — never your saved contacts&rsquo; chats or media.</p>
              <p className="opacity-70">(Placeholder wording — final legal text pending lawyer review.)</p>
            </div>
          )}
          <button type="button" onClick={() => setFull((s) => !s)} className="text-[13px] font-bold underline" style={{ color: '#001d21' }}>{full ? 'Hide full text' : 'Read full text'}</button>
        </div>
        <div className="mt-5 flex items-center justify-end gap-2">
          <button type="button" onClick={() => setFull(true)} className="rounded-xl bg-black/5 dark:bg-white/10 text-sm font-bold px-4 py-2.5 text-[#001d21] dark:text-[#faf6ed]">Not now</button>
          <button type="button" onClick={allow} className="rounded-xl text-sm font-black px-6 py-2.5" style={{ background: '#fcb632', color: '#001d21' }}>Allow</button>
        </div>
        <p className="mt-2 text-[11px] text-[#5b7175] dark:text-slate-400">You need to allow this to continue using the CRM.</p>
      </div>
    </div>
  );
}
