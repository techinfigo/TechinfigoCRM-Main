import React, { useEffect, useState } from 'react';
import { SettingsSectionCard } from '../SettingsSectionCard';
import { CheckCircle2, AlertTriangle, XCircle, Loader2, RefreshCw } from 'lucide-react';
import { auth } from '../../../firebase';
import { getBackupStatus } from '../../../services/portal';
import { KEYS } from '../../../storage';

type Light = 'ok' | 'warn' | 'bad' | 'loading';

const Row: React.FC<{ light: Light; label: string; detail: string }> = ({ light, label, detail }) => {
  const Icon = light === 'ok' ? CheckCircle2 : light === 'warn' ? AlertTriangle : light === 'bad' ? XCircle : Loader2;
  const color = light === 'ok' ? 'text-emerald-500' : light === 'warn' ? 'text-amber-500' : light === 'bad' ? 'text-red-500' : 'text-slate-400';
  return (
    <div className="flex items-center gap-3 py-2.5 border-b border-border-base dark:border-border-muted last:border-0">
      <Icon className={`w-5 h-5 shrink-0 ${color} ${light === 'loading' ? 'animate-spin' : ''}`} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-text-primary">{label}</p>
        <p className="text-xs text-text-muted">{detail}</p>
      </div>
    </div>
  );
};

const countFrom = (key: string): number => {
  try { const raw = localStorage.getItem(key); if (!raw) return 0; const v = JSON.parse(raw); return Array.isArray(v) ? v.length : 0; } catch { return 0; }
};

const ago = (ms: number): string => {
  const mins = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? '' : 's'} ago`;
  return `${Math.round(hrs / 24)} day(s) ago`;
};

export const HealthCheckCard: React.FC = () => {
  const [backup, setBackup] = useState<{ ok: boolean; lastAt: number | null } | null>(null);
  const [portalUp, setPortalUp] = useState<Light>('loading');
  const [loading, setLoading] = useState(true);

  const check = async () => {
    setLoading(true);
    setPortalUp('loading');
    try {
      const r = await getBackupStatus();
      setBackup({ ok: r.backup.ok, lastAt: r.backup.lastAt });
      setPortalUp('ok');
    } catch {
      setBackup(null);
      setPortalUp('bad');
    }
    setLoading(false);
  };

  useEffect(() => { void check(); }, []);

  const signedIn = !!auth.currentUser;
  const email = auth.currentUser?.email || '';
  const clients = countFrom(KEYS.clients);
  const leads = countFrom(KEYS.leads);

  // Backup light: ok if < 48h, warn if older, bad if failed/never.
  let backupLight: Light = 'loading';
  let backupDetail = 'Checking…';
  if (backup) {
    if (backup.lastAt === null) { backupLight = 'warn'; backupDetail = 'No backup has run yet.'; }
    else if (!backup.ok) { backupLight = 'bad'; backupDetail = `Last backup failed (${ago(backup.lastAt)}).`; }
    else if (Date.now() - backup.lastAt > 48 * 3600 * 1000) { backupLight = 'warn'; backupDetail = `Last backup was ${ago(backup.lastAt)} — older than usual.`; }
    else { backupLight = 'ok'; backupDetail = `Last backup ${ago(backup.lastAt)}.`; }
  } else if (!loading) { backupLight = 'bad'; backupDetail = 'Could not reach the backup service.'; }

  const lights: Light[] = [signedIn ? 'ok' : 'bad', portalUp, backupLight, clients + leads > 0 ? 'ok' : 'warn'];
  const allOk = lights.every((l) => l === 'ok');
  const anyBad = lights.some((l) => l === 'bad');

  return (
    <SettingsSectionCard
      title="Health Check"
      description="A quick look at whether everything is running fine."
    >
      <div className={`rounded-xl px-4 py-3 mb-4 flex items-center justify-between gap-3 ${allOk ? 'bg-emerald-500/10 text-emerald-600' : anyBad ? 'bg-red-500/10 text-red-600' : 'bg-amber-500/10 text-amber-600'}`}>
        <span className="font-bold text-sm">{loading ? 'Checking the system…' : allOk ? 'All systems working 👍' : anyBad ? 'Something needs attention' : 'Working, with a small warning'}</span>
        <button onClick={() => void check()} disabled={loading} className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg bg-black/5 dark:bg-white/10 disabled:opacity-50">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Re-check
        </button>
      </div>

      <div className="rounded-xl border border-border-base dark:border-border-muted px-4">
        <Row light={signedIn ? 'ok' : 'bad'} label="Signed in" detail={signedIn ? (email ? `Logged in as ${email}` : 'You are logged in.') : 'Not signed in.'} />
        <Row light={portalUp} label="Client portal service" detail={portalUp === 'ok' ? 'Reachable and responding.' : portalUp === 'bad' ? 'Could not reach the portal service.' : 'Checking…'} />
        <Row light={backupLight} label="Automatic backup" detail={backupDetail} />
        <Row light={clients + leads > 0 ? 'ok' : 'warn'} label="Your data" detail={`${clients} client(s) and ${leads} lead(s) loaded on this device.`} />
      </div>
    </SettingsSectionCard>
  );
};
