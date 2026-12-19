// errorLogV1 — built-in error tracking (own Firestore, no third party).
//
// Saves one entry per DISTINCT error (grouped by signature) under
//   users/{uid}/errorLogs/{sig}
// with a count + first/last time. Logging is best-effort: if a write fails it is
// swallowed so the user's action is never blocked or slowed. PRIVACY: only glitch
// context is stored (page, action, message, stack, user id + role, client id, device,
// time) — never passwords, OTPs, tokens, card numbers or any lead data.

import { db, auth } from '../firebase';
import { doc, setDoc, serverTimestamp, increment } from 'firebase/firestore';
import { errorLogEnabled } from '../phase2Flags';

type Ctx = { role?: string; clientId?: string };
let ctx: Ctx = {};
export function setErrorContext(next: Ctx) { ctx = { ...ctx, ...next }; }

// Strip anything that looks secret before it is ever stored.
const SECRET = /(password|passwd|pwd|otp|token|secret|authorization|cookie|card|cvv|cvc|pan|aadhaar|ssn)/i;
function scrub(s: string): string {
  if (!s) return '';
  let out = String(s).slice(0, 4000);
  // redact "key: value" / "key=value" pairs whose key looks sensitive
  out = out.replace(/([a-zA-Z_]{2,30})\s*[:=]\s*("?[^",\s}]{1,200}"?)/g, (m, k) => (SECRET.test(k) ? `${k}:[redacted]` : m));
  // redact long digit runs (card / account numbers)
  out = out.replace(/\b\d{12,19}\b/g, '[redacted-number]');
  return out;
}
function sig(page: string, action: string, message: string): string {
  const base = `${page}|${action}|${message}`.toLowerCase().replace(/\d+/g, '#').slice(0, 300);
  let h = 0; for (let i = 0; i < base.length; i++) { h = (h * 31 + base.charCodeAt(i)) | 0; }
  return 'e' + (h >>> 0).toString(36);
}

export type LogInput = { page?: string; action?: string; message: string; stack?: string; reported?: boolean; note?: string; screenshot?: string };

/** Fire-and-forget. Never throws, never blocks. No-op when the flag is OFF. */
export function logError(input: LogInput): void {
  try {
    if (!errorLogEnabled()) return;
    const uid = auth.currentUser?.uid;
    if (!uid || !db) return;
    const page = scrub(input.page || (typeof location !== 'undefined' ? location.hash || location.pathname : '')).slice(0, 120);
    const action = scrub(input.action || '').slice(0, 120);
    const message = scrub(input.message || 'Unknown error').slice(0, 500);
    const id = input.reported ? 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) : sig(page, action, message);
    const device = (typeof navigator !== 'undefined' ? navigator.userAgent : '').slice(0, 200);
    const base: Record<string, unknown> = {
      page, action, message,
      stack: scrub(input.stack || '').slice(0, 2000),
      role: ctx.role || '', clientId: ctx.clientId || '',
      device, lastAt: serverTimestamp(), count: increment(1),
      ...(input.reported ? { reported: true, note: scrub(input.note || '').slice(0, 500) } : {}),
      ...(input.screenshot ? { screenshot: String(input.screenshot).slice(0, 900000) } : {}),
    };
    // setDoc merge: first write also stamps firstAt + resolved:false without clobbering.
    void setDoc(doc(db, 'users', uid, 'errorLogs', id), base, { merge: true })
      .then(() => setDoc(doc(db, 'users', uid, 'errorLogs', id), { firstAt: serverTimestamp(), resolved: false }, { merge: true }).catch(() => {}))
      .catch(() => {});
    // Stage 2: serious (not user-reported) errors email the agency — server rate-limits.
    if (!input.reported && isSerious(input)) {
      void import('./portal').then((m) => m.sendErrorAlert({ sig: id, message, page, action, count: 1 }).catch(() => {})).catch(() => {});
    }
  } catch { /* logging must never break the app */ }
}

// Severity for the email alert (Stage 2) — kept here so one definition is shared.
export const SERIOUS = /(login|sign ?in|auth|payment|invoice|save failed|failed to save|sync|chunk|quota|permission-denied|cannot read|undefined is not)/i;
export function isSerious(input: LogInput): boolean {
  return SERIOUS.test(`${input.action || ''} ${input.message || ''}`);
}

let wired = false;
/** Attach global handlers once (window errors + unhandled promise rejections). */
export function wireGlobalErrorHandlers(): void {
  if (wired || typeof window === 'undefined') return;
  wired = true;
  window.addEventListener('error', (e) => logError({ action: 'window.onerror', message: e.message || String(e.error || 'error'), stack: e.error?.stack }));
  window.addEventListener('unhandledrejection', (e) => { const r = (e as PromiseRejectionEvent).reason; logError({ action: 'unhandledrejection', message: (r && (r.message || String(r))) || 'promise rejection', stack: r?.stack }); });
}
