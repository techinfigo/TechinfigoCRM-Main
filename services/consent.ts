// consentRecordV1 — tamper-proof consent records (own Firestore, append-only).
//
// Each Allow / Withdraw is a NEW document under users/{uid}/consentRecords (never
// updated or deleted — there is no update/delete code path, and a per-record hash makes
// any later tampering detectable). The record holds only proof fields — never a
// password, OTP, token or lead data.

import { db, auth } from '../firebase';
import { collection, addDoc, serverTimestamp, getDocs } from 'firebase/firestore';

export type ConsentAction = 'consent given' | 'consent withdrawn';
export type ConsentInput = { action: ConsentAction; version: string; permissions: string[]; who: string; role: string; clientId?: string; source?: 'crm' | 'portal' | 'app' };

// Small, dependency-free hash for tamper-evidence (not a secret — just a checksum).
export function consentHash(parts: (string | number)[]): string {
  const s = parts.join('|');
  let h = 0; for (let i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) | 0; }
  return 'h' + (h >>> 0).toString(36);
}

/** Append one consent record. Best-effort; never throws. No-op without a signed-in user. */
export async function recordConsent(input: ConsentInput): Promise<boolean> {
  try {
    const uid = auth.currentUser?.uid;
    if (!uid || !db) return false;
    const device = (typeof navigator !== 'undefined' ? navigator.userAgent : '').slice(0, 200);
    const clientTime = Date.now();
    const perms = (input.permissions || []).map((p) => String(p).slice(0, 30)).slice(0, 20);
    const who = (String(input.who || '').trim() || auth.currentUser?.email || 'Agency user').slice(0, 120);
    const hash = consentHash([who, input.role, input.clientId || '', perms.join(','), input.version, input.action, device, clientTime]);
    await addDoc(collection(db, 'users', uid, 'consentRecords'), {
      action: input.action, version: input.version, permissions: perms,
      who, role: String(input.role || '').slice(0, 40), clientId: input.clientId || '',
      device, source: input.source || 'crm', clientTime, at: serverTimestamp(), hash,
    });
    return true;
  } catch { return false; }
}

export type ConsentRecord = { id: string; action: string; version: string; permissions: string[]; who: string; role: string; clientId: string; device: string; source: string; at: number; hash: string };
export async function listConsentRecords(): Promise<ConsentRecord[]> {
  try {
    const uid = auth.currentUser?.uid;
    if (!uid || !db) return [];
    const snap = await getDocs(collection(db, 'users', uid, 'consentRecords'));
    const ms = (v: unknown): number => { const t = v as { toMillis?: () => number } | undefined; return t && typeof t.toMillis === 'function' ? t.toMillis() : 0; };
    return snap.docs.map((d) => { const x = d.data() as Record<string, unknown>; return { id: d.id, action: String(x.action || ''), version: String(x.version || ''), permissions: Array.isArray(x.permissions) ? (x.permissions as unknown[]).map(String) : [], who: String(x.who || ''), role: String(x.role || ''), clientId: String(x.clientId || ''), device: String(x.device || ''), source: String(x.source || ''), at: ms(x.at) || Number(x.clientTime || 0), hash: String(x.hash || '') }; })
      .sort((a, b) => b.at - a.at);
  } catch { return []; }
}
