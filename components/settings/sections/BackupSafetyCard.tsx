import React, { useState } from 'react';
import { SettingsSectionCard } from '../SettingsSectionCard';
import { Button } from '../../common/Button';
import { Download, CheckCircle2, AlertTriangle, Cloud, CloudOff } from 'lucide-react';
import { KEYS } from '../../../storage';

interface BackupSafetyCardProps {
  onBackupNow: () => void;
  cloudSyncOn?: boolean;
  canManageData?: boolean;
}

const readLastBackup = (): number => {
  try { return Number(localStorage.getItem(KEYS.lastBackupAt) || 0); } catch { return 0; }
};

const ago = (ms: number): string => {
  if (!ms) return 'never';
  const mins = Math.floor((Date.now() - ms) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? '' : 's'} ago`;
  const days = Math.floor(hrs / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
};

/**
 * Step 11C: Backup & Safety status — shows when the last full backup was taken,
 * whether cloud sync is on, and a one-tap "Download backup now" button.
 * Nudges a fresh backup if none in the last 7 days.
 */
export const BackupSafetyCard: React.FC<BackupSafetyCardProps> = ({ onBackupNow, cloudSyncOn = false, canManageData = true }) => {
  const [lastBackup, setLastBackup] = useState<number>(readLastBackup);
  const stale = !lastBackup || Date.now() - lastBackup > 7 * 24 * 60 * 60 * 1000;

  const backup = () => {
    onBackupNow();
    // Export writes the timestamp to storage synchronously; re-read to refresh.
    setTimeout(() => setLastBackup(readLastBackup()), 300);
  };

  return (
    <SettingsSectionCard
      title="Backup & Safety"
      description="Keep a copy of all your CRM data safe."
    >
      <div className="space-y-3">
        {/* Cloud sync status */}
        <div className="flex items-center gap-2.5 text-sm">
          {cloudSyncOn ? (
            <><Cloud className="w-4 h-4 text-emerald-600" /> <span className="text-slate-700 dark:text-slate-200">Cloud sync is <b className="text-emerald-600">on</b> — your data is saved online automatically.</span></>
          ) : (
            <><CloudOff className="w-4 h-4 text-amber-600" /> <span className="text-slate-700 dark:text-slate-200">Cloud sync is <b className="text-amber-600">off</b> — this device only. Keep regular backups.</span></>
          )}
        </div>

        {/* Last backup status */}
        <div className={`flex items-start gap-2.5 rounded-xl border p-3 ${stale ? 'border-amber-300 bg-amber-50 dark:bg-amber-500/10' : 'border-emerald-200 bg-emerald-50 dark:bg-emerald-500/10'}`}>
          {stale ? <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" /> : <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />}
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              Last backup: {ago(lastBackup)}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {stale
                ? 'It has been a while. Download a fresh backup so nothing can be lost.'
                : 'Your data is backed up. A weekly backup is a good habit.'}
            </p>
          </div>
        </div>

        <Button leftIcon={<Download className="w-4 h-4" />} onClick={backup} disabled={!canManageData}>
          Download backup now
        </Button>
        <p className="text-xs text-slate-400">Saves a single <code className="text-[11px]">.json</code> file with all clients, leads, invoices and settings. Keep it somewhere safe (Google Drive, email to yourself).</p>
      </div>
    </SettingsSectionCard>
  );
};
