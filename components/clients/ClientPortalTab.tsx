import React, { useState, useEffect } from 'react';
import { MonitorSmartphone, KeyRound, MessageCircle, Loader2, Power, ExternalLink, RefreshCw, GitBranch, Users, Plus, Trash2, LayoutGrid, Webhook, Copy, Sparkles, FileBarChart } from 'lucide-react';
import type { Client, ClientPlanItem } from '../../types';
import { PORTAL_URL, makePassword, setupPortal, setPortalTeam, BUSINESS_PIPELINES, PORTAL_FEATURE_OPTIONS, setPortalFeatures, setPortalLimits, PORTAL_ROLES, getPortalWebhook, WEBHOOK_BASE, setPortalAutomations, generatePortalReport, setPortalStageModel, type PortalRole } from '../../services/portal';

/**
 * Give a client their own dashboard: phone number + a starter password.
 * Calendar, invoices and services are sent automatically after that.
 */
export const ClientPortalTab: React.FC<{
  client: Client;
  plans: ClientPlanItem[];
  onUpdateClient: (client: Client) => void;
  onSyncNow: () => void;
}> = ({ client, plans, onUpdateClient, onSyncNow }) => {
  const on = !!client.portal?.enabled;
  const [phone, setPhone] = useState(client.portal?.phone || (client.phone || '').replace(/\D/g, '').slice(-10));
  const [password, setPassword] = useState('');
  const [bizType, setBizType] = useState(client.portal?.businessType || 'general');
  const [features, setFeatures] = useState<string[]>(client.portal?.features?.length ? client.portal.features : ['leads']);
  const [featBusy, setFeatBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shareText, setShareText] = useState<string | null>(null);
  const [synced, setSynced] = useState(false);

  // Team members: each logs in with their own number + password + a role (Step 3).
  type TeamRow = { name: string; phone: string; password: string; role: PortalRole; existing: boolean };
  const [team, setTeam] = useState<TeamRow[]>(() => (client.portal?.team || []).map((m) => ({ name: m.name, phone: m.phone, password: '', role: (m.role as PortalRole) || 'sales', existing: true })));
  const [teamBusy, setTeamBusy] = useState(false);
  const [teamMsg, setTeamMsg] = useState<string | null>(null);
  const [teamErr, setTeamErr] = useState<string | null>(null);
  // Step 3: Super-Admin limit on how many team members this client can have.
  const [maxTeam, setMaxTeam] = useState<number>(client.portal?.limits?.maxTeam ?? 5);
  const [limitBusy, setLimitBusy] = useState(false);
  const [limitMsg, setLimitMsg] = useState<string | null>(null);
  // Step 7: lead-capture webhook URL for this client.
  const [hookToken, setHookToken] = useState<string>('');
  const [copied, setCopied] = useState<string>('');
  useEffect(() => {
    if (!on) return;
    getPortalWebhook(client.id).then(setHookToken).catch(() => {});
  }, [on, client.id]);
  // Step 10: optional automations (all OFF by default, Super-Admin turns on).
  const [autom, setAutom] = useState({
    whatsappWelcome: !!client.portal?.automations?.whatsappWelcome,
    sourceSummary: !!client.portal?.automations?.sourceSummary,
    monthlyReport: !!client.portal?.automations?.monthlyReport,
  });
  const [automBusy, setAutomBusy] = useState(false);
  const [automMsg, setAutomMsg] = useState<string | null>(null);
  const [reportBusy, setReportBusy] = useState(false);
  const [reportMsg, setReportMsg] = useState<string | null>(null);
  const toggleAutom = async (key: 'whatsappWelcome' | 'sourceSummary' | 'monthlyReport', value: boolean) => {
    const next = { ...autom, [key]: value };
    setAutom(next); setAutomBusy(true); setAutomMsg(null);
    try {
      await setPortalAutomations(client.id, { [key]: value });
      onUpdateClient({ ...client, portal: { ...(client.portal || { enabled: on, phone }), automations: next } });
      setAutomMsg('Saved.');
    } catch {
      setAutom(autom); // revert on failure — no silent data loss
      setAutomMsg('Could not save.');
    }
    setAutomBusy(false);
  };
  const runReport = async () => {
    setReportBusy(true); setReportMsg(null);
    try {
      await generatePortalReport(client.id);
      setReportMsg('Report ready — the client can see it in their portal.');
    } catch { setReportMsg('Could not generate the report.'); }
    setReportBusy(false);
  };
  const hookUrl = hookToken ? `${WEBHOOK_BASE}/${hookToken}` : '';
  const formSnippet = hookUrl ? `<form action="${hookUrl}" method="POST">
  <input name="name" placeholder="Your name" required />
  <input name="phone" placeholder="Phone number" required />
  <input name="message" placeholder="Message" />
  <input type="hidden" name="source" value="Website" />
  <button type="submit">Send</button>
</form>` : '';
  const copy = (text: string, which: string) => { navigator.clipboard?.writeText(text).then(() => { setCopied(which); setTimeout(() => setCopied(''), 1500); }).catch(() => {}); };

  const addMember = () => setTeam((t) => [...t, { name: '', phone: '', password: '', role: 'sales', existing: false }]);
  const updateMember = (i: number, patch: Partial<TeamRow>) => setTeam((t) => t.map((m, k) => (k === i ? { ...m, ...patch } : m)));
  const removeMember = (i: number) => setTeam((t) => t.filter((_, k) => k !== i));
  const saveLimit = async () => {
    setLimitBusy(true); setLimitMsg(null);
    try {
      await setPortalLimits(client.id, { maxTeam });
      onUpdateClient({ ...client, portal: { ...(client.portal || { enabled: on, phone }), limits: { ...(client.portal?.limits || {}), maxTeam } } });
      setLimitMsg('Saved.');
    } catch { setLimitMsg('Could not save.'); }
    setLimitBusy(false);
  };
  const saveTeam = async () => {
    setTeamBusy(true); setTeamErr(null); setTeamMsg(null);
    try {
      const members = team.map((m) => ({ name: m.name.trim(), phone: m.phone.replace(/\D/g, '').slice(-10), password: m.password || undefined, role: m.role }));
      const r = await setPortalTeam(client.id, members);
      setTeam(r.team.map((m) => ({ name: m.name, phone: m.phone, password: '', role: (m.role as PortalRole) || 'sales', existing: true })));
      onUpdateClient({ ...client, portal: { ...(client.portal || { enabled: on, phone }), team: r.team } });
      setTeamMsg(r.team.length ? `Saved. ${r.team.length} team member${r.team.length === 1 ? '' : 's'} can log in.` : 'Team cleared.');
    } catch (e) {
      setTeamErr(e instanceof Error ? e.message : 'Could not save the team.');
    }
    setTeamBusy(false);
  };

  const waNumber = (() => {
    const d = (phone || '').replace(/\D/g, '');
    return d.length === 10 ? `91${d}` : d;
  })();

  const save = async (enabled: boolean, withPassword: boolean) => {
    setBusy(true);
    setError(null);
    const pass = withPassword ? password || makePassword(client) : '';
    try {
      const r = await setupPortal(client.id, phone, pass, enabled, bizType);
      onUpdateClient({ ...client, portal: { enabled: r.portal.enabled, phone: r.portal.phone, since: client.portal?.since || new Date().toISOString(), businessType: bizType, features: client.portal?.features, team: client.portal?.team } });
      if (enabled) onSyncNow();
      if (pass) {
        setPassword(pass);
        setShareText(
          `Namaste ${client.name} ji 🙏\n\nAapka Techinfigo dashboard ready hai. Yahan aap content calendar dekh sakte hain, posts approve kar sakte hain aur payments dekh sakte hain.\n\n👉 ${PORTAL_URL}\n📱 Mobile: ${r.portal.phone}\n🔑 Password: ${pass}\n\nPehli baar login ke baad password badal lijiye (menu → Change password).\n– Sachin, Techinfigo`,
        );
      } else setShareText(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.');
    }
    setBusy(false);
  };

  // Save the chosen pipeline template AND turn on the new 5-stage system in one step.
  const savePipeline = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await setupPortal(client.id, phone, '', true, bizType);
      await setPortalStageModel(client.id, 'v2');
      try { localStorage.setItem(`crm_stagev2_${client.id}`, 'v2'); } catch { /* ignore */ }
      onUpdateClient({ ...client, portal: { enabled: r.portal.enabled, phone: r.portal.phone, since: client.portal?.since || new Date().toISOString(), businessType: bizType, features: client.portal?.features, team: client.portal?.team } });
      onSyncNow();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save pipeline.');
    }
    setBusy(false);
  };

  const toggleFeature = (id: string) => {
    if (id === 'leads') return; // Leads is always unlocked
    setFeatures((prev) => (prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id]));
  };

  const saveFeatures = async () => {
    setFeatBusy(true);
    setError(null);
    try {
      const list = Array.from(new Set(['leads', ...features]));
      await setPortalFeatures(client.id, list);
      onUpdateClient({ ...client, portal: { ...(client.portal || { enabled: on, phone }), features: list } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save features.');
    } finally {
      setFeatBusy(false);
    }
  };

  const featuresDirty = JSON.stringify([...features].sort()) !== JSON.stringify([...(client.portal?.features?.length ? client.portal.features : ['leads'])].sort());

  const waiting = plans.filter((p) => p.changeRequested).length;
  const input = 'w-full h-10 px-3 rounded-lg border border-border-base dark:border-slate-600 bg-white dark:bg-slate-800 text-sm';

  return (
    <div className="space-y-5 max-w-5xl">
      <div className={`rounded-xl border p-4 flex items-start gap-3 ${on ? 'border-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 dark:border-emerald-500/40' : 'border-border-base dark:border-slate-700'}`}>
        <MonitorSmartphone className={`w-6 h-6 shrink-0 ${on ? 'text-emerald-600' : 'text-text-muted'}`} />
        <div className="flex-1">
          <p className="font-bold text-text-heading dark:text-white">{on ? 'Client portal is ON' : 'Client portal is off'}</p>
          <p className="text-sm text-text-muted">
            {on
              ? `${client.name} logs in at ${PORTAL_URL.replace('https://', '')} with ${client.portal?.phone}. They see their calendar (approve / ask changes), invoices with UPI pay, services and proposal. Never: notes, logins, other clients.`
              : 'Give the client their own login to see the content calendar, approve posts, and see invoices.'}
          </p>
          {on && waiting > 0 && <p className="mt-2 text-sm font-semibold text-amber-700 dark:text-amber-300">✏️ {waiting} change request{waiting > 1 ? 's' : ''} from the client waiting in the Calendar tab.</p>}
        </div>
        {on && (
          <a href={PORTAL_URL} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold inline-flex items-center gap-1 text-text-muted hover:text-text-base">
            Open <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <label className="block">
          <span className="text-sm font-semibold">Client’s mobile (login)</span>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="numeric" placeholder="10-digit mobile" className={`${input} mt-1`} />
        </label>
        <label className="block">
          <span className="text-sm font-semibold">
            {on ? 'New password' : 'Starter password'} <span className="font-normal text-text-muted">(leave empty to make one)</span>
          </span>
          <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="auto: e.g. jain-4821" className={`${input} mt-1`} autoComplete="off" />
        </label>
      </div>

      <div className="grid lg:grid-cols-2 gap-5 items-start">
      <div className="rounded-xl border border-border-base dark:border-slate-700 p-4">
        <div className="flex items-start gap-3">
          <GitBranch className="w-5 h-5 shrink-0 text-text-muted mt-0.5" />
          <div className="flex-1">
            <p className="font-semibold text-text-heading dark:text-white text-sm">Leads pipeline for this client</p>
            <p className="text-sm text-text-muted">Pick the stages that match this client’s business. Their portal Leads board uses these — the client can’t change it.</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <select value={bizType} onChange={(e) => setBizType(e.target.value)} className={`${input} max-w-xs`}>
                {BUSINESS_PIPELINES.map((b) => (
                  <option key={b.id} value={b.id}>{b.label}</option>
                ))}
              </select>
              {on && (
                <button type="button" disabled={busy} onClick={() => void savePipeline()} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-secondary-accent text-secondary-accent-text text-sm font-semibold disabled:opacity-50">
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  {bizType !== (client.portal?.businessType || 'general') ? 'Save pipeline' : 'Apply 5-stage board'}
                </button>
              )}
            </div>
            <p className="mt-2 text-xs text-text-muted">This sets the business type <b>and</b> turns on the new 5-stage board for this client. If the portal still shows the old stages (Enquiry / Negotiation / Booked), click this once, then ask the client to refresh their portal.</p>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-border-base dark:border-slate-700 p-4">
        <div className="flex items-start gap-3">
          <LayoutGrid className="w-5 h-5 shrink-0 text-text-muted mt-0.5" />
          <div className="flex-1">
            <p className="font-semibold text-text-heading dark:text-white text-sm">Features unlocked for this client</p>
            <p className="text-sm text-text-muted">Tick what the client can see in their portal. Locked ones show a “Coming soon” padlock. Leads is always on.</p>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PORTAL_FEATURE_OPTIONS.map((f) => {
                const checked = f.id === 'leads' || features.includes(f.id);
                const locked = f.id === 'leads';
                return (
                  <label key={f.id} className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm font-medium ${checked ? 'border-secondary-accent/40 bg-secondary-accent/5' : 'border-border-base dark:border-slate-700'} ${locked ? 'opacity-70 cursor-default' : 'cursor-pointer'}`}>
                    <input type="checkbox" checked={checked} disabled={locked} onChange={() => toggleFeature(f.id)} className="h-4 w-4 accent-secondary-accent" />
                    <span className="text-text-heading dark:text-slate-200">{f.label}</span>
                    {locked && <span className="ml-auto text-[10px] font-bold uppercase tracking-wide text-text-muted">Always on</span>}
                  </label>
                );
              })}
            </div>
            {featuresDirty && (
              <button type="button" disabled={featBusy} onClick={saveFeatures} className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-secondary-accent text-secondary-accent-text text-sm font-semibold disabled:opacity-50">
                {featBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Save features
              </button>
            )}
          </div>
        </div>
      </div>
      </div>

      {on && (
        <div className="rounded-xl border border-border-base dark:border-slate-700 p-4">
          <div className="flex items-start gap-3">
            <Users className="w-5 h-5 shrink-0 text-text-muted mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-text-heading dark:text-white text-sm">Team access</p>
              <p className="text-sm text-text-muted">Add the client’s staff. Each person logs in with their own mobile number + password, with a <b>role</b> that controls what they can do. Leave the password blank to keep an existing one.</p>

              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold">Max team members:</span>
                <input type="number" min={1} max={50} value={maxTeam} onChange={(e) => setMaxTeam(Math.max(1, Math.min(50, Number(e.target.value) || 1)))} className={`${input} w-20`} />
                {maxTeam !== (client.portal?.limits?.maxTeam ?? 5) && (
                  <button type="button" disabled={limitBusy} onClick={saveLimit} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-secondary-accent text-secondary-accent-text text-sm font-semibold disabled:opacity-50">{limitBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Save limit</button>
                )}
                {limitMsg && <span className="text-sm text-emerald-600 font-medium">{limitMsg}</span>}
              </div>

              <div className="mt-3 space-y-2">
                {team.length === 0 && <p className="text-sm text-text-muted italic">No team members yet. Only the owner can log in.</p>}
                {team.map((m, i) => (
                  <div key={i} className="flex flex-wrap items-center gap-2">
                    <input value={m.name} onChange={(e) => updateMember(i, { name: e.target.value })} placeholder="Name (e.g. Pooja)" className={`${input} flex-1 min-w-[120px]`} />
                    <input value={m.phone} onChange={(e) => updateMember(i, { phone: e.target.value })} placeholder="10-digit mobile" inputMode="numeric" className={`${input} w-36`} />
                    <input value={m.password} onChange={(e) => updateMember(i, { password: e.target.value })} placeholder={m.existing ? 'Password (keep)' : 'Set password'} className={`${input} w-36`} />
                    <select value={m.role} onChange={(e) => updateMember(i, { role: e.target.value as PortalRole })} title="What this person can do" className={`${input} w-44`}>
                      {PORTAL_ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                    </select>
                    <button type="button" onClick={() => removeMember(i)} title="Remove" className="h-10 w-10 grid place-items-center rounded-lg text-text-muted hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"><Trash2 className="w-4 h-4" /></button>
                  </div>
                ))}
                {team.length > 0 && (
                  <p className="text-xs text-text-muted pt-1">
                    Roles: <b>Manager</b> = all leads, add/edit, change stage · <b>Sales</b> = only their own leads · <b>Reception</b> = add leads, mark visits · <b>Site Team</b> = only their visits, no adding.
                  </p>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" onClick={addMember} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border-base dark:border-slate-600 text-sm font-semibold text-text-heading dark:text-white"><Plus className="w-4 h-4" /> Add team member</button>
                <button type="button" disabled={teamBusy} onClick={saveTeam} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-secondary-accent text-secondary-accent-text text-sm font-semibold disabled:opacity-50">{teamBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Save team</button>
                {teamMsg && <span className="text-sm text-emerald-600 font-medium">{teamMsg}</span>}
                {teamErr && <span className="text-sm text-rose-600 font-medium">{teamErr}</span>}
              </div>
              <p className="mt-2 text-xs text-text-muted">Removing a member signs them out right away (everyone re-logs in once). Same portal link for all: {PORTAL_URL}</p>
            </div>
          </div>
        </div>
      )}

      {on && (
        <div className="rounded-xl border border-border-base dark:border-slate-700 p-4">
          <div className="flex items-start gap-3">
            <Webhook className="w-5 h-5 shrink-0 text-text-muted mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-text-heading dark:text-white text-sm">Lead capture (website &amp; ads)</p>
              <p className="text-sm text-text-muted">Any lead sent to this secret link lands straight in {client.name}&rsquo;s pipeline (stage New). Give it to their web person or connect IndiaMART / JustDial / Google via Zapier. The client never sees this link.</p>
              {hookUrl ? (
                <div className="mt-3 space-y-3">
                  <div>
                    <span className="text-xs font-semibold text-text-muted">Webhook URL</span>
                    <div className="flex items-center gap-2 mt-1">
                      <input readOnly value={hookUrl} className={`${input} font-mono text-xs`} onFocus={(e) => e.currentTarget.select()} />
                      <button type="button" onClick={() => copy(hookUrl, 'url')} className="h-10 px-3 inline-flex items-center gap-1.5 rounded-lg border border-border-base dark:border-slate-600 text-sm font-semibold shrink-0"><Copy className="w-4 h-4" /> {copied === 'url' ? 'Copied' : 'Copy'}</button>
                    </div>
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-text-muted">Website form snippet (paste on their site)</span>
                    <div className="flex items-start gap-2 mt-1">
                      <pre className="flex-1 min-w-0 overflow-x-auto whitespace-pre text-[11px] bg-slate-50 dark:bg-slate-800 rounded-lg p-2.5 border border-border-base dark:border-slate-700">{formSnippet}</pre>
                      <button type="button" onClick={() => copy(formSnippet, 'snip')} className="h-10 px-3 inline-flex items-center gap-1.5 rounded-lg border border-border-base dark:border-slate-600 text-sm font-semibold shrink-0"><Copy className="w-4 h-4" /> {copied === 'snip' ? 'Copied' : 'Copy'}</button>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-xs text-text-muted">Loading the webhook link…</p>
              )}
            </div>
          </div>
        </div>
      )}

      {on && (
        <div className="rounded-xl border border-border-base dark:border-slate-700 p-4">
          <div className="flex items-start gap-3">
            <Sparkles className="w-5 h-5 shrink-0 text-text-muted mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-text-heading dark:text-white text-sm">Optional automations</p>
              <p className="text-sm text-text-muted">Extra helpers for {client.name}. All are <b>off</b> unless you turn them on. Nothing changes the client&rsquo;s existing data.</p>

              <div className="mt-3 space-y-2">
                {([
                  { key: 'sourceSummary' as const, label: 'Lead-source summary', desc: 'Show the client where their leads came from (Website, Ads, Walk-in) in their portal.' },
                  { key: 'monthlyReport' as const, label: 'Monthly report', desc: 'Make a simple month report (leads, sources, visits, posts) the client can open in their portal. Built automatically on the 1st.' },
                  { key: 'whatsappWelcome' as const, label: 'WhatsApp welcome message', desc: 'Prepare a ready welcome message for new leads. (Sending needs WhatsApp Business setup — for now it only drafts the text.)' },
                ]).map((a) => (
                  <label key={a.key} className="flex items-start gap-3 p-2.5 rounded-lg border border-border-base dark:border-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autom[a.key]}
                      disabled={automBusy}
                      onChange={(e) => toggleAutom(a.key, e.target.checked)}
                      className="mt-0.5 w-4 h-4 shrink-0"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-text-heading dark:text-white">{a.label}</span>
                      <span className="block text-xs text-text-muted">{a.desc}</span>
                    </span>
                  </label>
                ))}
              </div>
              {automMsg && <p className="mt-2 text-sm text-emerald-600 font-medium">{automMsg}</p>}

              {autom.monthlyReport && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button type="button" disabled={reportBusy} onClick={runReport} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-border-base dark:border-slate-600 text-sm font-semibold text-text-heading dark:text-white disabled:opacity-50">{reportBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileBarChart className="w-4 h-4" />} Generate this month&rsquo;s report now</button>
                  {reportMsg && <span className="text-sm text-emerald-600 font-medium">{reportMsg}</span>}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {error && <p className="text-sm text-rose-600">{error}</p>}

      <div className="flex flex-wrap gap-2">
        {!on ? (
          <button type="button" disabled={busy} onClick={() => save(true, true)} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-secondary-accent text-secondary-accent-text text-sm font-semibold disabled:opacity-50">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <MonitorSmartphone className="w-4 h-4" />} Give portal access
          </button>
        ) : (
          <>
            <button type="button" disabled={busy} onClick={() => save(true, true)} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-border-base dark:border-slate-600 text-sm font-semibold disabled:opacity-50">
              <KeyRound className="w-4 h-4" /> Reset password
            </button>
            <button type="button" disabled={busy} onClick={() => save(true, false)} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-border-base dark:border-slate-600 text-sm font-semibold disabled:opacity-50">
              Save number
            </button>
            <button
              type="button"
              onClick={() => {
                onSyncNow();
                setSynced(true);
                setTimeout(() => setSynced(false), 2500);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-border-base dark:border-slate-600 text-sm font-semibold"
            >
              <RefreshCw className="w-4 h-4" /> {synced ? 'Sent ✓' : 'Update portal now'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => window.confirm(`Switch off ${client.name}'s portal? They will be logged out.`) && save(false, false)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-rose-300 text-rose-600 text-sm font-semibold disabled:opacity-50"
            >
              <Power className="w-4 h-4" /> Switch off
            </button>
          </>
        )}
      </div>

      {shareText && (
        <div className="rounded-xl border border-amber-300/70 bg-amber-50/60 dark:bg-amber-400/5 p-4 space-y-3">
          <p className="text-sm font-semibold">Login ready. Send it to the client (the password is shown only now):</p>
          <pre className="whitespace-pre-wrap text-sm bg-white dark:bg-slate-800 rounded-lg p-3 border border-border-base dark:border-slate-700">{shareText}</pre>
          <a
            href={`https://wa.me/${waNumber}?text=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#25d366] text-white text-sm font-semibold"
          >
            <MessageCircle className="w-4 h-4" /> Send on WhatsApp
          </a>
        </div>
      )}

      <div className="text-sm text-text-muted space-y-1">
        <p className="font-semibold text-text-base dark:text-slate-200">How approvals work</p>
        <p>1. In the Calendar tab, open a post/reel, paste the Canva or Drive link in “Design preview link”, and set it to Making.</p>
        <p>2. The client sees “Waiting for your approval” → taps Approve or Request change.</p>
        <p>3. You get a phone alert, and the item turns Approved (or shows their comment) here in the CRM by itself.</p>
      </div>
    </div>
  );
};
