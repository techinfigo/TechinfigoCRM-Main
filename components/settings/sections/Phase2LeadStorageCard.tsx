import React, { useEffect, useState } from 'react';
import { SettingsSectionCard } from '../SettingsSectionCard';
import { Button } from '../../common/Button';
import { auth, isFirebaseConfigured } from '../../../firebase';
import { load, KEYS } from '../../../storage';
import { Lead } from '../../../types';
import { migrateLeadsToRecords, countLeadRecords, MigrationResult } from '../../../leadSync';
import {
  leadMirrorEnabled,
  setLeadMirror,
  leadReadFromRecordsEnabled,
} from '../../../phase2Flags';

/**
 * PHASE 2 control panel (Step 2A). Self-contained: reads leads from local
 * storage and the uid from auth so it needs no new props threaded through the
 * app. Everything here only ADDS a parallel "safe records" copy — it never
 * touches the existing leads, so running it cannot lose data.
 */

/** Leads may be stored as a raw array (legacy) or as { state, history, redo }. */
function readBlobLeads(): Lead[] {
  const raw = load<any>(KEYS.leads, []);
  if (Array.isArray(raw)) return raw;
  if (raw && Array.isArray(raw.state)) return raw.state;
  return [];
}

interface Props {
  canManageData: boolean;
}

export const Phase2LeadStorageCard: React.FC<Props> = ({ canManageData }) => {
  const uid = isFirebaseConfigured ? auth.currentUser?.uid ?? null : null;
  const [blobCount, setBlobCount] = useState<number>(() => readBlobLeads().length);
  const [recordCount, setRecordCount] = useState<number | null>(null);
  const [mirror, setMirror] = useState<boolean>(leadMirrorEnabled());
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<MigrationResult | null>(null);
  const [error, setError] = useState<string>('');

  const readingLive = leadReadFromRecordsEnabled();

  const refreshCounts = async () => {
    setBlobCount(readBlobLeads().length);
    if (!uid) return;
    const n = await countLeadRecords(uid);
    setRecordCount(n);
  };

  useEffect(() => {
    void refreshCounts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCopy = async () => {
    if (!uid) {
      setError('Not signed in to the cloud, so there is nothing to copy to.');
      return;
    }
    setBusy(true);
    setError('');
    setResult(null);
    const r = await migrateLeadsToRecords(uid, readBlobLeads());
    setResult(r);
    setBusy(false);
    void refreshCounts();
  };

  const handleToggleMirror = (on: boolean) => {
    setLeadMirror(on);
    setMirror(on);
  };

  if (!isFirebaseConfigured) {
    return (
      <SettingsSectionCard
        title="Phase 2 — Safe lead storage"
        description="Cloud is not configured on this build, so safe lead storage is unavailable here."
      >
        <p className="text-sm text-text-muted">Sign in to the cloud to use this.</p>
      </SettingsSectionCard>
    );
  }

  return (
    <SettingsSectionCard
      title="Phase 2 — Safe lead storage"
      description="Keeps a second, safer copy of every lead (one record per lead) so two devices or the portal can never wipe each other's list. This only ADDS a copy — your existing leads are never touched."
    >
      <div className="space-y-5">
        {/* Counts */}
        <div className="flex flex-wrap gap-3">
          <div className="flex-1 min-w-[140px] rounded-xl border border-border-base dark:border-border-muted p-3">
            <div className="text-xs text-text-muted uppercase tracking-wide">Leads now (old box)</div>
            <div className="text-2xl font-extrabold text-text-base">{blobCount}</div>
          </div>
          <div className="flex-1 min-w-[140px] rounded-xl border border-border-base dark:border-border-muted p-3">
            <div className="text-xs text-text-muted uppercase tracking-wide">Safe records</div>
            <div className="text-2xl font-extrabold text-text-base">
              {recordCount === null ? '—' : recordCount < 0 ? 'error' : recordCount}
            </div>
          </div>
        </div>

        {/* Step 1: copy */}
        <div>
          <h4 className="font-semibold text-text-base">1. Copy my leads to safe storage</h4>
          <p className="text-xs text-text-muted mb-2">
            Makes a safe record of each lead you already have. Safe to press more than once — it only tops up, never deletes.
          </p>
          <div className="flex items-center gap-2">
            <Button onClick={handleCopy} disabled={!canManageData || busy}>
              {busy ? 'Copying…' : 'Copy leads to safe storage'}
            </Button>
            <Button variant="outline" onClick={() => void refreshCounts()} disabled={busy}>
              Refresh counts
            </Button>
          </div>

          {result && (
            <div
              className={`mt-3 rounded-xl p-3 text-sm ${
                result.ok
                  ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300'
                  : 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300'
              }`}
            >
              {result.ok ? (
                <>✅ All matched. Old box: <b>{result.oldCount}</b> · Safe records: <b>{result.newCount}</b>. Every lead copied.</>
              ) : result.error ? (
                <>❌ Could not copy: {result.error}</>
              ) : (
                <>
                  ⚠️ Old box: <b>{result.oldCount}</b> · Safe records: <b>{result.newCount}</b>. Missing{' '}
                  <b>{result.missingIds.length}</b> — try the copy again. If it keeps failing, tell me before switching anything.
                </>
              )}
            </div>
          )}
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        </div>

        {/* Step 2: mirror toggle */}
        <div className="pt-4 border-t border-border-base dark:border-border-muted">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={mirror}
              disabled={!canManageData}
              onChange={(e) => handleToggleMirror(e.target.checked)}
              className="mt-1 h-4 w-4"
            />
            <span>
              <span className="font-semibold text-text-base">
                2. Also save new leads to safe storage (keep it in sync)
              </span>
              <span className="block text-xs text-text-muted">
                From now on, every new or edited lead is copied to safe storage automatically. You can switch this off any time — it only adds a copy, nothing changes on your screens.
              </span>
            </span>
          </label>
        </div>

        {/* Read source status (set in Step 2C only) */}
        <div className="pt-4 border-t border-border-base dark:border-border-muted">
          <div className="text-xs text-text-muted uppercase tracking-wide">Reading leads from</div>
          <div className="font-semibold text-text-base">
            {readingLive ? 'Safe records (live) — the switch is ON' : 'Old box (default)'}
          </div>
          <p className="text-xs text-text-muted mt-1">
            The live switch is turned on only in Step 2C, after the counts above match and you say go.
          </p>
        </div>
      </div>
    </SettingsSectionCard>
  );
};
