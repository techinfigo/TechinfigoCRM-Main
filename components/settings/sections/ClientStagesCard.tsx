import React, { useMemo, useState } from 'react';
import { SettingsSectionCard } from '../SettingsSectionCard';
import { Button } from '../../common/Button';
import { load, KEYS } from '../../../storage';
import { Client } from '../../../types';
import { setPortalStageModel } from '../../../services/portal';

/**
 * Client-CRM Step 2 control: turn the new 5-stage pipeline ON or OFF per client.
 * This sets `stageModel` on that client's portal (the single source of truth).
 * OFF (default) = the client's portal works exactly as today. ON = the 5 fixed
 * stages with per-business labels, and stages stop jumping back.
 */
interface Props {
  canManageData: boolean;
}

function readClients(): Client[] {
  const raw = load<any>(KEYS.clients, []);
  const arr = Array.isArray(raw) ? raw : Array.isArray(raw?.state) ? raw.state : [];
  return arr as Client[];
}

const hintKey = (id: string) => `crm_stagev2_${id}`;
const isOnLocally = (id: string) => {
  try { return localStorage.getItem(hintKey(id)) === 'v2'; } catch { return false; }
};

export const ClientStagesCard: React.FC<Props> = ({ canManageData }) => {
  const portalClients = useMemo(() => readClients().filter((c) => c.portal?.enabled), []);
  const [clientId, setClientId] = useState<string>(() => portalClients[0]?.id || '');
  const [on, setOn] = useState<boolean>(() => (portalClients[0]?.id ? isOnLocally(portalClients[0].id) : false));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string>('');

  const pickClient = (id: string) => {
    setClientId(id);
    setOn(isOnLocally(id));
    setMsg('');
  };

  const apply = async (next: boolean) => {
    if (!clientId) return;
    setBusy(true);
    setMsg('');
    try {
      await setPortalStageModel(clientId, next ? 'v2' : '');
      try { if (next) localStorage.setItem(hintKey(clientId), 'v2'); else localStorage.removeItem(hintKey(clientId)); } catch { /* ignore */ }
      setOn(next);
      setMsg(next
        ? '✅ New 5-stage pipeline is ON for this client. Ask them to refresh their portal.'
        : '↩️ Switched back to the old pipeline for this client.');
    } catch (e) {
      setMsg('❌ Could not change it. Check you are signed in, then try again.');
    }
    setBusy(false);
  };

  const clientName = portalClients.find((c) => c.id === clientId)?.name || '';

  return (
    <SettingsSectionCard
      title="Client CRM — Step 2: 5-stage pipeline"
      description="Turns on the new 5 fixed stages (with clinic / real-estate labels) for one client, and stops their leads jumping back. OFF by default — the client's portal works exactly as today until you turn it on."
    >
      {portalClients.length === 0 ? (
        <p className="text-sm text-text-muted">No client has a portal yet. Create a client portal first.</p>
      ) : (
        <div className="space-y-4">
          <div>
            <label className="block text-xs text-text-muted uppercase tracking-wide mb-1">Client</label>
            <select
              value={clientId}
              onChange={(e) => pickClient(e.target.value)}
              className="rounded-xl bg-slate-100 dark:bg-zinc-800/60 text-sm font-semibold text-text-base dark:text-slate-200 px-3 py-2 border border-transparent focus:outline-none focus:ring-2 focus:ring-secondary-accent w-full max-w-sm"
            >
              {portalClients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>

          <div className="rounded-xl border border-border-base dark:border-border-muted p-3">
            <div className="text-xs text-text-muted uppercase tracking-wide">New 5-stage pipeline for {clientName || 'this client'}</div>
            <div className={`font-extrabold text-lg ${on ? 'text-green-600' : 'text-text-base'}`}>{on ? 'ON ✅' : 'OFF (default)'}</div>
          </div>

          <div className="flex items-center gap-2">
            {!on ? (
              <Button onClick={() => void apply(true)} disabled={!canManageData || busy || !clientId}>
                {busy ? 'Working…' : 'Turn ON for this client'}
              </Button>
            ) : (
              <Button variant="outline" onClick={() => void apply(false)} disabled={!canManageData || busy}>
                {busy ? 'Working…' : 'Turn OFF (back to old)'}
              </Button>
            )}
          </div>

          {msg && <p className="text-sm text-text-base">{msg}</p>}

          <p className="text-xs text-text-muted">
            This only changes the chosen client. Their existing leads keep all details, notes and history — nothing is deleted. You can flip it back any time.
          </p>
        </div>
      )}
    </SettingsSectionCard>
  );
};
