import {
  collection,
  doc,
  getDocs,
  setDoc,
  writeBatch,
  deleteDoc,
  onSnapshot,
  QuerySnapshot,
  DocumentData,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase';
import { Lead } from './types';

/**
 * PHASE 2 — leads stored one Firestore document per lead, with live sync.
 *
 * Mirrors the proven taskSync.ts pattern. Today the app keeps every lead in ONE
 * big JSON blob (appData/crm_leads, 1 MB cap, last-write-wins — the cause of
 * leads "disappearing"). Here each lead is its own document under
 *   users/{uid}/leads/{leadId}
 * so two devices (or the portal + CRM) can never overwrite each other's whole
 * list, and changes sync live.
 *
 * SAFETY: this file is additive. Nothing calls it until the migration has run,
 * counts have matched, and the owner has switched the read source. The old blob
 * is never deleted. When Firebase isn't configured every function is a safe
 * no-op so the app still runs fully offline/local.
 */

const leadsCollection = (uid: string) => collection(db, 'users', uid, 'leads');
const leadDoc = (uid: string, leadId: string) => doc(db, 'users', uid, 'leads', leadId);

/** Firestore rejects `undefined`; strip it (JSON round-trip drops undefined keys). */
function sanitizeForFirestore<T>(value: T): DocumentData {
  return JSON.parse(JSON.stringify(value ?? null));
}

/**
 * Subscribe to live lead updates. Fires immediately with the current set and
 * again on every change. Returns an unsubscribe function.
 */
export function subscribeToLeads(
  uid: string,
  callback: (leads: Lead[]) => void,
): () => void {
  if (!isFirebaseConfigured || !uid) return () => {};
  try {
    return onSnapshot(
      leadsCollection(uid),
      (snapshot: QuerySnapshot<DocumentData>) => {
        callback(snapshot.docs.map((d) => d.data() as Lead));
      },
      (err) => console.error('Lead sync: subscription error', err),
    );
  } catch (err) {
    console.error('Lead sync: failed to subscribe', err);
    return () => {};
  }
}

/** Create or update a single lead. */
export async function saveLeadToCloud(uid: string, lead: Lead): Promise<void> {
  if (!isFirebaseConfigured || !uid || !lead?.id) return;
  try {
    await setDoc(leadDoc(uid, lead.id), sanitizeForFirestore(lead));
  } catch (err) {
    console.error(`Lead sync: failed to save lead "${lead.id}"`, err);
  }
}

/** Delete a single lead. */
export async function deleteLeadFromCloud(uid: string, leadId: string): Promise<void> {
  if (!isFirebaseConfigured || !uid || !leadId) return;
  try {
    await deleteDoc(leadDoc(uid, leadId));
  } catch (err) {
    console.error(`Lead sync: failed to delete lead "${leadId}"`, err);
  }
}

/** How many lead documents currently exist in the per-record collection. */
export async function countLeadRecords(uid: string): Promise<number> {
  if (!isFirebaseConfigured || !uid) return 0;
  try {
    const snap = await getDocs(leadsCollection(uid));
    return snap.size;
  } catch (err) {
    console.error('Lead sync: failed to count lead records', err);
    return -1;
  }
}

export type MigrationResult = {
  ok: boolean;
  oldCount: number;      // leads in the existing blob
  newCount: number;      // lead documents after writing
  missingIds: string[];  // blob ids that did NOT make it into records
  error?: string;
};

/**
 * One-time COPY (never move) of the blob's leads into per-record documents.
 * The old blob is left untouched. Writes in batches (Firestore caps a batch at
 * 500). Afterwards it counts the records and compares the exact id sets, so the
 * owner sees "old N vs new N, every id matches" before switching the read source.
 */
export async function migrateLeadsToRecords(uid: string, blobLeads: Lead[]): Promise<MigrationResult> {
  const oldCount = blobLeads.length;
  if (!isFirebaseConfigured || !uid) {
    return { ok: false, oldCount, newCount: 0, missingIds: [], error: 'Firebase not configured.' };
  }
  const valid = blobLeads.filter((l) => l && l.id);
  try {
    // Write in chunks of 450 (under Firestore's 500-op batch limit).
    for (let i = 0; i < valid.length; i += 450) {
      const batch = writeBatch(db);
      for (const lead of valid.slice(i, i + 450)) {
        batch.set(leadDoc(uid, lead.id), sanitizeForFirestore(lead));
      }
      await batch.commit();
    }
    // Verify: read everything back and compare id sets.
    const snap = await getDocs(leadsCollection(uid));
    const recordIds = new Set(snap.docs.map((d) => d.id));
    const missingIds = valid.map((l) => l.id).filter((id) => !recordIds.has(id));
    return { ok: missingIds.length === 0, oldCount, newCount: snap.size, missingIds };
  } catch (err) {
    return { ok: false, oldCount, newCount: 0, missingIds: [], error: String(err) };
  }
}
