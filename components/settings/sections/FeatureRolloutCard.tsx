import React, { useMemo, useState } from 'react';
import { SettingsSectionCard } from '../SettingsSectionCard';
import { Button } from '../../common/Button';
import { Loader2, Rocket, Check } from 'lucide-react';
import type { Client } from '../../../types';
import { PORTAL_FEATURE_OPTIONS, setPortalFeatures } from '../../../services/portal';

interface FeatureRolloutCardProps {
  clients: Client[];
  onUpdateClient?: (client: Client) => void;
  onLogActivity?: (entry: { actionType: string; entityType: string; entityName?: string; entityId?: string; details: string }) => void;
}

// "Leads" is always on, so it is not a rollout choice.
const FEATURES = PORTAL_FEATURE_OPTIONS.filter((f) => f.id !== 'leads');

/**
 * Phase 2c — Feature rollout. Pick one feature, then tick which clients get it
 * (one, a few, or "All clients" in one tap). Nothing changes until you press
 * Apply, which shows a summary first. Unticking turns the feature off at once;
 * the client's data is never deleted. Every change is logged.
 */
export const FeatureRolloutCard: React.FC<FeatureRolloutCardProps> = ({ clients, onUpdateClient, onLogActivity }) => {
  const portalClients = useMemo(() => clients.filter((c) => c.portal?.enabled), [clients]);
  const [feature, setFeature] = useState(FEATURES[0]?.id || 'customers');
  const featureLabel = FEATURES.find((f) => f.id === feature)?.label || feature;

  // Which clients currently have this feature.
  const current = useMemo(() => {
    const m: Record<string, boolean> = {};
    for (const c of portalClients) m[c.id] = !!c.portal?.features?.includes(feature);
    return m;
  }, [portalClients, feature]);

  // Draft selection (starts from current whenever the feature changes).
  const [draft, setDraft] = useState<Record<string, boolean>>({});
  const draftFor = (id: string) => (id in draft ? draft[id] : current[id]);
  const changeFeature = (f: string) => { setFeature(f); setDraft({}); setConfirm(false); setMsg(null); };

  const allOn = portalClients.length > 0 && portalClients.every((c) => draftFor(c.id));
  const toggleAll = (val: boolean) => {
    const next: Record<string, boolean> = {};
    for (const c of portalClients) next[c.id] = val;
    setDraft(next);
  };
  const toggleOne = (id: string, val: boolean) => setDraft((d) => ({ ...d, [id]: val }));

  // What will actually change on Apply.
  const changes = portalClients.filter((c) => draftFor(c.id) !== current[c.id]);
  const willOn = changes.filter((c) => draftFor(c.id));
  const willOff = changes.filter((c) => !draftFor(c.id));

  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const apply = async () => {
    setBusy(true); setMsg(null);
    let done = 0; let failed = 0;
    for (const c of changes) {
      const on = draftFor(c.id);
      const cur = c.portal?.features || [];
      const next = on ? Array.from(new Set([...cur, feature])) : cur.filter((f) => f !== feature);
      try {
        await setPortalFeatures(c.id, next);
        onUpdateClient?.({ ...c, portal: { ...(c.portal || { enabled: true, phone: '' }), features: next } });
        onLogActivity?.({ actionType: 'FEATURE_ROLLOUT', entityType: 'Client', entityId: c.id, entityName: c.name, details: `${on ? 'Enabled' : 'Disabled'} "${featureLabel}" for ${c.name}` });
        done++;
      } catch { failed++; }
    }
    setBusy(false); setConfirm(false); setDraft({});
    setMsg(failed ? `Applied to ${done} client${done === 1 ? '' : 's'}; ${failed} could not be saved.` : `Done — updated ${done} client${done === 1 ? '' : 's'}.`);
  };

  return (
    <SettingsSectionCard
      title="Feature rollout"
      description="Turn a client feature on or off for one, a few, or all clients. Nothing changes until you press Apply."
    >
      {portalClients.length === 0 ? (
        <p className="text-sm text-text-muted">No clients have a portal yet. Give a client portal access first (Clients → open a client → Client CRM).</p>
      ) : (
        <div className="space-y-4">
          {/* Feature picker */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-text-heading dark:text-white">Feature:</span>
            <select
              value={feature}
              onChange={(e) => changeFeature(e.target.value)}
              className="h-10 px-3 rounded-lg border border-border-base dark:border-slate-600 bg-bg-base dark:bg-slate-800 text-sm font-semibold"
            >
              {FEATURES.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
          </div>

          {/* All clients */}
          <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-border-base dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 cursor-pointer">
            <input type="checkbox" checked={allOn} onChange={(e) => toggleAll(e.target.checked)} className="w-4 h-4" />
            <span className="text-sm font-bold text-text-heading dark:text-white">All clients ({portalClients.length})</span>
            <span className="text-xs text-text-muted">— one tap to turn <b>{featureLabel}</b> on for everyone</span>
          </label>

          {/* Per-client list */}
          <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
            {portalClients.map((c) => {
              const on = draftFor(c.id);
              const changed = on !== current[c.id];
              return (
                <label key={c.id} className={`flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer ${changed ? 'border-amber-400 bg-amber-50/60 dark:bg-amber-500/10' : 'border-border-base dark:border-slate-700'}`}>
                  <input type="checkbox" checked={on} onChange={(e) => toggleOne(c.id, e.target.checked)} className="w-4 h-4" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-text-heading dark:text-white truncate">{c.name}</span>
                    <span className="block text-xs text-text-muted">{c.portal?.businessType || 'general'}</span>
                  </span>
                  {changed && <span className="text-[11px] font-bold text-amber-600 whitespace-nowrap">{on ? 'will turn ON' : 'will turn OFF'}</span>}
                </label>
              );
            })}
          </div>

          {/* Apply with confirm */}
          {msg && <p className="text-sm text-emerald-600 font-medium">{msg}</p>}
          {changes.length === 0 ? (
            <p className="text-xs text-text-muted">Tick or untick clients above to roll this feature out.</p>
          ) : !confirm ? (
            <Button leftIcon={<Rocket className="w-4 h-4" />} onClick={() => { setConfirm(true); setMsg(null); }}>
              Review &amp; apply ({changes.length} change{changes.length === 1 ? '' : 's'})
            </Button>
          ) : (
            <div className="rounded-xl border border-border-base dark:border-slate-700 p-3 space-y-2">
              <p className="text-sm font-semibold text-text-heading dark:text-white">Confirm changes to <b>{featureLabel}</b>:</p>
              {willOn.length > 0 && <p className="text-sm text-emerald-700 dark:text-emerald-400">Turn <b>ON</b> for {willOn.length}: {willOn.map((c) => c.name).join(', ')}</p>}
              {willOff.length > 0 && <p className="text-sm text-rose-600">Turn <b>OFF</b> for {willOff.length}: {willOff.map((c) => c.name).join(', ')}</p>}
              <div className="flex items-center gap-2 pt-1">
                <Button leftIcon={busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} disabled={busy} onClick={apply}>
                  {busy ? 'Applying…' : 'Yes, apply'}
                </Button>
                <Button variant="outline" disabled={busy} onClick={() => setConfirm(false)}>Cancel</Button>
              </div>
            </div>
          )}
          <p className="text-xs text-text-muted">Turning a feature off hides it in that client&rsquo;s portal but never deletes their data. New clients added later do not get a feature until you roll it out to them.</p>
        </div>
      )}
    </SettingsSectionCard>
  );
};
