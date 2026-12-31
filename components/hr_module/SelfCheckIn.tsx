import React, { useState } from 'react';
import { MapPin, LogIn, LogOut, CheckCircle2, Wifi, ShieldAlert, Settings2 } from 'lucide-react';
import type { TeamMember, DailyAttendanceRecord, AttendanceEntry } from '../../types';

const todayKey = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const nowHHMM = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** Fetch this browser's public IP (works in the user's real browser). */
const getPublicIp = async (): Promise<string | null> => {
  try {
    const r = await fetch('https://api.ipify.org?format=json', { cache: 'no-store' });
    const j = await r.json();
    return typeof j.ip === 'string' ? j.ip : null;
  } catch {
    return null;
  }
};

/**
 * Self check-in / check-out for the logged-in member, locked to the office
 * network: the check-in only goes through when the member's public IP matches
 * an office IP the admin saved. Off the office network it is blocked, so nobody
 * can mark attendance from home or mobile data.
 */
export const SelfCheckIn: React.FC<{
  member: TeamMember | null;
  records: DailyAttendanceRecord[];
  officeIps: string[];
  canManageOffice: boolean;
  onSaveAttendance: (record: DailyAttendanceRecord) => void;
  onSetOfficeIps: (ips: string[]) => void;
}> = ({ member, records, officeIps, canManageOffice, onSaveAttendance, onSetOfficeIps }) => {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err' | 'info'; text: string } | null>(null);
  const [netOpen, setNetOpen] = useState(false);

  if (!member) return null;

  const dk = todayKey();
  const todayRec = records.find((r) => r.date === dk);
  const myEntry = todayRec?.entries.find((e) => e.memberId === member.id);

  // Upsert my entry into today's record and save.
  const saveMyEntry = (patch: Partial<AttendanceEntry>) => {
    const base: AttendanceEntry = myEntry || { memberId: member.id, status: 'Present' };
    const nextEntry: AttendanceEntry = { ...base, ...patch };
    const entries = todayRec
      ? todayRec.entries.some((e) => e.memberId === member.id)
        ? todayRec.entries.map((e) => (e.memberId === member.id ? nextEntry : e))
        : [...todayRec.entries, nextEntry]
      : [nextEntry];
    onSaveAttendance({ id: todayRec?.id || `att-${dk}`, date: dk, entries });
  };

  const verifyOffice = async (): Promise<boolean> => {
    if (officeIps.length === 0) {
      setMsg({ tone: 'err', text: 'Office network is not set yet. Ask the admin to set it from the office.' });
      return false;
    }
    const ip = await getPublicIp();
    if (!ip) { setMsg({ tone: 'err', text: "Couldn't check your network. Try again." }); return false; }
    if (!officeIps.includes(ip)) {
      setMsg({ tone: 'err', text: 'You are not on the office network. Check-in works only on office WiFi.' });
      return false;
    }
    return true;
  };

  const doCheckIn = async () => {
    setBusy(true); setMsg(null);
    if (await verifyOffice()) {
      saveMyEntry({ status: 'Present', checkInTime: nowHHMM() });
      setMsg({ tone: 'ok', text: `Checked in at ${nowHHMM()}.` });
    }
    setBusy(false);
  };
  const doCheckOut = async () => {
    setBusy(true); setMsg(null);
    if (await verifyOffice()) {
      saveMyEntry({ checkOutTime: nowHHMM() });
      setMsg({ tone: 'ok', text: `Checked out at ${nowHHMM()}.` });
    }
    setBusy(false);
  };

  const setOfficeNow = async () => {
    setBusy(true); setMsg(null);
    const ip = await getPublicIp();
    if (!ip) { setMsg({ tone: 'err', text: "Couldn't read this network's IP. Try again." }); setBusy(false); return; }
    if (!officeIps.includes(ip)) onSetOfficeIps([...officeIps, ip]);
    setMsg({ tone: 'ok', text: `Saved this network as office (${ip}).` });
    setBusy(false);
  };

  return (
    <div className="rounded-xl border border-border-base dark:border-slate-700 bg-white dark:bg-slate-800/60 px-3 py-2 mb-3">
      <div className="flex items-center gap-2">
        <MapPin className="w-4 h-4 shrink-0 text-text-muted" />
        <p className="min-w-0 flex-1 text-sm font-semibold truncate">
          {myEntry?.checkInTime
            ? <span className="text-emerald-600 dark:text-emerald-400">In {myEntry.checkInTime}{myEntry.checkOutTime ? ` · Out ${myEntry.checkOutTime}` : ''}</span>
            : <span className="text-text-muted">Not checked in</span>}
        </p>
        {msg && (
          <span className={`hidden sm:inline text-[11px] font-semibold truncate max-w-[40%] ${msg.tone === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : msg.tone === 'err' ? 'text-rose-600 dark:text-rose-400' : 'text-text-muted'}`}>{msg.text}</span>
        )}
        {canManageOffice && (
          <button type="button" onClick={() => setNetOpen((o) => !o)} title="Office network" className={`shrink-0 w-7 h-7 grid place-items-center rounded-lg ${netOpen ? 'bg-secondary-accent/20 text-secondary-accent-text' : 'text-text-muted hover:bg-bg-muted'}`}>
            <Settings2 className="w-4 h-4" />
          </button>
        )}
        {!myEntry?.checkInTime ? (
          <button type="button" disabled={busy} onClick={doCheckIn} className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-secondary-accent text-secondary-accent-text text-sm font-bold disabled:opacity-50">
            <LogIn className="w-4 h-4" /> {busy ? '…' : 'Check in'}
          </button>
        ) : !myEntry?.checkOutTime ? (
          <button type="button" disabled={busy} onClick={doCheckOut} className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border-base dark:border-slate-600 text-sm font-bold disabled:opacity-50">
            <LogOut className="w-4 h-4" /> {busy ? '…' : 'Check out'}
          </button>
        ) : (
          <span className="shrink-0 text-xs font-semibold text-text-muted">Done ✓</span>
        )}
      </div>

      {msg && (
        <p className={`sm:hidden mt-1 text-[11px] font-semibold flex items-center gap-1 ${msg.tone === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : msg.tone === 'err' ? 'text-rose-600 dark:text-rose-400' : 'text-text-muted'}`}>
          {msg.tone === 'err' ? <ShieldAlert className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}{msg.text}
        </p>
      )}

      {canManageOffice && netOpen && (
        <div className="mt-2 pt-2 border-t border-border-base dark:border-slate-700">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-text-muted flex items-center gap-1"><Wifi className="w-3.5 h-3.5" /> {officeIps.length ? `${officeIps.length} saved` : 'Not set'}</span>
            <button type="button" disabled={busy} onClick={setOfficeNow} className="text-xs font-bold px-2.5 py-1 rounded-lg bg-brandDark text-white dark:bg-slate-700 disabled:opacity-50">+ Use this network</button>
            {officeIps.map((ip) => (
              <span key={ip} className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-700 text-text-base dark:text-slate-200">
                {ip}
                <button type="button" onClick={() => onSetOfficeIps(officeIps.filter((x) => x !== ip))} title="Remove" className="text-slate-400 hover:text-rose-600 font-bold">×</button>
              </span>
            ))}
          </div>
          <p className="text-[10px] text-text-muted mt-1">Sit on the office WiFi once and tap. If the ISP IP changes, add the new one.</p>
        </div>
      )}
    </div>
  );
};
