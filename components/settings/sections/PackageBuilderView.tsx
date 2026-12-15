import React, { useMemo, useState, useEffect } from 'react';
import { AppSettings, FeatureKey, PermissionAction, ServicePackageTemplate, PackageTaskRow, Client, SavedPackage, PackageLine, BillReminder, AgreedService } from '../../../types';
import { SettingsSectionCard } from '../SettingsSectionCard';
import { Input } from '../../common/Input';
import { Button } from '../../common/Button';
import { Plus, Trash2, Package } from 'lucide-react';
import { DEFAULT_RATES, priceTier, teamCostPerHour, type PackageTier, type TierPricing } from '../../../selectors/packagePricing';
import { DEFAULT_TEMPLATES, freshTemplate } from '../../../selectors/packageTemplates';
import { getDocumentType } from '../../../selectors/clientBilling';

/**
 * Part K (K2 + K3) — Package Builder: edit a service template's tasks and see
 * the Starter / Business / Growth price, profit and margin live. My Agency /
 * Super Admin only. Never shown to clients.
 */

interface Props {
  appSettings: AppSettings;
  onSaveSettings: (settings: AppSettings) => void;
  hasPermission: (featureKey: FeatureKey, action: PermissionAction) => boolean;
  clients?: Client[];
  onUpdateClient?: (client: Client) => void;
  onCreateQuotation?: (data: { clientId?: string; title: string; content: string; budget: string }) => void;
  currentUserName?: string;
}

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const pct = (n: number) => `${Math.round(n * 100)}%`;
const TIERS: { key: PackageTier; label: string }[] = [
  { key: 'starter', label: 'Starter' },
  { key: 'business', label: 'Business' },
  { key: 'growth', label: 'Growth' },
];

export const PackageBuilderView: React.FC<Props> = ({ appSettings, onSaveSettings, hasPermission, clients = [], onUpdateClient, onCreateQuotation, currentUserName }) => {
  const canManage = hasPermission('adminSettings', 'canManage');
  const rates = appSettings.packaging?.rates ?? DEFAULT_RATES;

  const seeded = appSettings.packaging?.templates?.length ? appSettings.packaging.templates : DEFAULT_TEMPLATES;
  const [templates, setTemplates] = useState<ServicePackageTemplate[]>(seeded);
  const [selectedId, setSelectedId] = useState<string>(seeded[0]?.id || '');
  const [changed, setChanged] = useState(false);
  const [marginOverride, setMarginOverride] = useState<number>(rates.targetMargin);
  const [tryPrice, setTryPrice] = useState<Record<PackageTier, string>>({ starter: '', business: '', growth: '' });

  // K4 — Build a package for a client/enquiry.
  const [buildClientId, setBuildClientId] = useState<string>('');
  const [picked, setPicked] = useState<Record<string, PackageTier>>({}); // templateId -> tier
  const [bundleAmt, setBundleAmt] = useState<string>('');
  const [bundleOn, setBundleOn] = useState<'Monthly' | 'One-Time'>('Monthly');
  const [buildMsg, setBuildMsg] = useState<string>('');

  useEffect(() => {
    const t = appSettings.packaging?.templates?.length ? appSettings.packaging.templates : DEFAULT_TEMPLATES;
    setTemplates(t);
    setSelectedId((prev) => (t.some((x) => x.id === prev) ? prev : t[0]?.id || ''));
    setChanged(false);
  }, [appSettings]);

  const selected = templates.find((t) => t.id === selectedId) || templates[0];

  const num = (v: string) => {
    const n = v === '' ? 0 : Number(v);
    return isNaN(n) || n < 0 ? 0 : n;
  };

  const mutateSelected = (fn: (t: ServicePackageTemplate) => ServicePackageTemplate) => {
    setTemplates((prev) => prev.map((t) => (t.id === selected.id ? fn(t) : t)));
    setChanged(true);
  };
  const setRow = (rowId: string, patch: Partial<PackageTaskRow>) =>
    mutateSelected((t) => ({ ...t, rows: t.rows.map((r) => (r.id === rowId ? { ...r, ...patch } : r)) }));
  const addRow = () =>
    mutateSelected((t) => ({ ...t, rows: [...t.rows, { id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, task: 'New task', qtyStarter: 0, qtyBusiness: 0, qtyGrowth: 0, teamHours: 0, sachinHours: 0, toolsCost: 0 }] }));
  const delRow = (rowId: string) => mutateSelected((t) => ({ ...t, rows: t.rows.filter((r) => r.id !== rowId) }));

  const addTemplate = () => {
    const name = window.prompt('Name this new service (e.g. WhatsApp marketing, Branding):', '');
    if (name === null) return;
    const t = freshTemplate(name.trim());
    setTemplates((prev) => [...prev, t]);
    setSelectedId(t.id);
    setChanged(true);
  };
  const deleteTemplate = () => {
    if (!selected) return;
    if (!window.confirm(`Delete the "${selected.name}" template? This cannot be undone.`)) return;
    setTemplates((prev) => {
      const next = prev.filter((t) => t.id !== selected.id);
      setSelectedId(next[0]?.id || '');
      return next;
    });
    setChanged(true);
  };

  const handleSave = () => {
    onSaveSettings({ ...appSettings, packaging: { ...(appSettings.packaging || {}), templates } });
    setChanged(false);
  };

  const pricing = useMemo(() => {
    if (!selected) return null;
    const out = {} as Record<PackageTier, TierPricing>;
    TIERS.forEach(({ key }) => { out[key] = priceTier(selected.rows, key, rates, marginOverride); });
    return out;
  }, [selected, rates, marginOverride]);

  // K4 — the built package from the current picks (real prices at target margin).
  const build = useMemo(() => {
    const lines: (PackageLine & { tier: PackageTier; cost: number })[] = [];
    for (const t of templates) {
      const tier = picked[t.id];
      if (!tier) continue;
      const p = priceTier(t.rows, tier, rates);
      lines.push({ templateId: t.id, name: `${t.name} — ${tier[0].toUpperCase()}${tier.slice(1)}`, billing: t.billing, price: p.price, tier, cost: p.cost });
    }
    const monthly = lines.filter((l) => l.billing === 'Monthly');
    const oneTime = lines.filter((l) => l.billing === 'One-Time');
    const monthlyGross = monthly.reduce((a, l) => a + l.price, 0);
    const oneTimeGross = oneTime.reduce((a, l) => a + l.price, 0);
    const disc = Math.max(0, Number(bundleAmt) || 0);
    const monthlyNet = Math.max(0, monthlyGross - (bundleOn === 'Monthly' ? disc : 0));
    const oneTimeNet = Math.max(0, oneTimeGross - (bundleOn === 'One-Time' ? disc : 0));
    const totalCost = lines.reduce((a, l) => a + l.cost, 0);
    const totalNet = monthlyNet + oneTimeNet;
    const margin = totalNet > 0 ? (totalNet - totalCost) / totalNet : 0;
    return { lines, monthly, oneTime, monthlyGross, oneTimeGross, monthlyNet, oneTimeNet, totalCost, totalNet, margin, disc };
  }, [templates, picked, rates, bundleAmt, bundleOn]);

  if (!selected || !pricing) {
    return (
      <SettingsSectionCard title="Package Builder" description="No templates yet.">
        <Button onClick={addTemplate} disabled={!canManage}><Plus className="w-4 h-4 mr-1" /> New service</Button>
      </SettingsSectionCard>
    );
  }

  return (
    <div className="space-y-6">
      <SettingsSectionCard
        title="Package Builder"
        description={`Prices are before GST. Team cost ${inr(teamCostPerHour(rates))}/hour, your hour ${inr(rates.sachinHourValue)}, target margin ${pct(rates.targetMargin)}. Change these in “Package Rates”.`}
      >
        {/* Template picker */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {templates.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedId(t.id)}
              className={`px-3 py-1.5 rounded-full text-sm font-semibold border transition ${t.id === selected.id ? 'bg-premium-accent text-white border-premium-accent' : 'border-border-base dark:border-border-muted text-text-muted hover:text-text-heading'}`}
            >
              {t.name}
            </button>
          ))}
          <button type="button" onClick={addTemplate} disabled={!canManage} className="px-3 py-1.5 rounded-full text-sm font-semibold border border-dashed border-border-base dark:border-border-muted text-text-muted inline-flex items-center gap-1">
            <Plus className="w-3.5 h-3.5" /> New service
          </button>
        </div>

        {/* Template header: name + billing + notes */}
        <div className="grid gap-3 sm:grid-cols-2 mb-4">
          <Input value={selected.name} disabled={!canManage} onChange={(e) => mutateSelected((t) => ({ ...t, name: e.target.value }))} label="Service name" />
          <div>
            <label className="block text-xs font-semibold text-text-muted mb-1">Billing</label>
            <div className="flex gap-2">
              {(['Monthly', 'One-Time'] as const).map((b) => (
                <button key={b} type="button" disabled={!canManage} onClick={() => mutateSelected((t) => ({ ...t, billing: b }))}
                  className={`flex-1 rounded-lg border px-3 py-2 text-sm font-semibold ${selected.billing === b ? 'border-premium-accent bg-premium-accent/10 text-premium-accent' : 'border-border-base dark:border-border-muted text-text-muted'}`}>
                  {b}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Editable rows */}
        <div className="overflow-x-auto -mx-2 px-2">
          <table className="w-full text-sm border-collapse min-w-[720px]">
            <thead>
              <tr className="text-left text-[11px] uppercase text-text-muted">
                <th className="py-2 pr-2">Task</th>
                <th className="py-2 px-1 text-center">Starter</th>
                <th className="py-2 px-1 text-center">Business</th>
                <th className="py-2 px-1 text-center">Growth</th>
                <th className="py-2 px-1 text-center">Team h (each)</th>
                <th className="py-2 px-1 text-center">Your h (each)</th>
                <th className="py-2 px-1 text-center">Tools ₹ (each)</th>
                <th className="py-2 pl-1"></th>
              </tr>
            </thead>
            <tbody>
              {selected.rows.map((r) => (
                <tr key={r.id} className="border-t border-border-base dark:border-border-muted">
                  <td className="py-1.5 pr-2 min-w-[180px]">
                    <input value={r.task} disabled={!canManage} onChange={(e) => setRow(r.id, { task: e.target.value })}
                      className="w-full bg-transparent border border-transparent hover:border-border-base focus:border-premium-accent rounded px-1.5 py-1 outline-none" />
                  </td>
                  {(['qtyStarter', 'qtyBusiness', 'qtyGrowth', 'teamHours', 'sachinHours', 'toolsCost'] as const).map((f) => (
                    <td key={f} className="py-1.5 px-1">
                      <input type="number" step="any" value={String(r[f])} disabled={!canManage}
                        onChange={(e) => setRow(r.id, { [f]: num(e.target.value) } as Partial<PackageTaskRow>)}
                        className="w-16 text-center bg-bg-base dark:bg-bg-muted border border-border-base dark:border-border-muted rounded px-1 py-1 outline-none focus:border-premium-accent" />
                    </td>
                  ))}
                  <td className="py-1.5 pl-1 text-right">
                    <button type="button" disabled={!canManage} onClick={() => delRow(r.id)} className="text-text-muted hover:text-rose-600" aria-label="Delete row">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2 flex-wrap">
          <Button variant="secondary" size="sm" onClick={addRow} disabled={!canManage}><Plus className="w-4 h-4 mr-1" /> Add task</Button>
          <button type="button" onClick={deleteTemplate} disabled={!canManage} className="text-xs font-semibold text-rose-600 hover:underline">Delete this service</button>
        </div>

        <div className="mt-4">
          <Input label="Notes (extras the client pays directly, etc.)" value={selected.notes || ''} disabled={!canManage}
            onChange={(e) => mutateSelected((t) => ({ ...t, notes: e.target.value }))} placeholder="e.g. Ad budget extra, paid by the client" />
        </div>
      </SettingsSectionCard>

      {/* Margin slider + tier cards */}
      <SettingsSectionCard title="Price, profit and margin" description="Live from the tasks above. Slide the margin to try different prices.">
        <div className="flex items-center gap-4 mb-5">
          <span className="text-sm font-semibold text-text-muted whitespace-nowrap">Margin: {pct(marginOverride)}</span>
          <input type="range" min={0} max={90} step={1} value={Math.round(marginOverride * 100)}
            onChange={(e) => setMarginOverride(Number(e.target.value) / 100)} className="flex-1 accent-premium-accent" />
          <Button variant="secondary" size="sm" onClick={() => setMarginOverride(rates.targetMargin)}>Reset</Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {TIERS.map(({ key, label }) => {
            const p = pricing[key];
            const belowMin = p.actualMargin < rates.minMargin;
            const tp = tryPrice[key];
            const tpNum = tp === '' ? null : Number(tp);
            const tpMargin = tpNum && tpNum > 0 ? (tpNum - p.cost) / tpNum : null;
            const tpBelow = tpMargin !== null && tpMargin < rates.minMargin;
            return (
              <div key={key} className="rounded-2xl border border-border-base dark:border-border-muted p-4 bg-white dark:bg-slate-800/50">
                <p className="text-xs font-bold uppercase tracking-wide text-text-muted">{label}</p>
                <p className="text-2xl font-extrabold text-text-heading dark:text-white mt-1">{inr(p.price)}</p>
                <p className="text-[11px] text-text-muted">{selected.billing === 'Monthly' ? 'per month' : 'one-time'} · before GST</p>
                <div className="mt-3 space-y-1 text-xs">
                  <div className="flex justify-between"><span className="text-text-muted">Profit</span><span className="font-semibold">{inr(p.profit)}</span></div>
                  <div className="flex justify-between"><span className="text-text-muted">Margin</span><span className={`font-semibold ${belowMin ? 'text-rose-600' : 'text-emerald-600'}`}>{pct(p.actualMargin)}</span></div>
                  <div className="flex justify-between"><span className="text-text-muted">Total hours</span><span>{(p.teamHours + p.sachinHours).toLocaleString('en-IN')}</span></div>
                  <div className="flex justify-between"><span className="text-text-muted">Cost</span><span>{inr(p.cost)}</span></div>
                  <div className="flex justify-between"><span className="text-text-muted">{selected.billing === 'Monthly' ? 'Clients / member' : 'Projects / member'}</span><span>{p.clientsPerMember ? p.clientsPerMember.toFixed(1) : '—'}</span></div>
                </div>
                {belowMin && <p className="mt-2 text-[11px] font-semibold text-rose-600">Below your minimum margin ({pct(rates.minMargin)}).</p>}

                {/* Discount check */}
                <div className="mt-3 pt-3 border-t border-border-base dark:border-border-muted">
                  <label className="block text-[11px] text-text-muted mb-1">Try a price (discount check)</label>
                  <input type="number" value={tp} onChange={(e) => setTryPrice((s) => ({ ...s, [key]: e.target.value }))}
                    placeholder={String(p.price)} className="w-full bg-bg-base dark:bg-bg-muted border border-border-base dark:border-border-muted rounded px-2 py-1.5 text-sm outline-none focus:border-premium-accent" />
                  {tpMargin !== null && (
                    <p className={`mt-1 text-[11px] font-semibold ${tpBelow ? 'text-rose-600' : 'text-emerald-600'}`}>
                      Margin {pct(tpMargin)}{tpBelow ? ` · Below minimum — you lose ${inr(p.profit - (tpNum! - p.cost))} profit` : ''}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex justify-end">
          <Button onClick={handleSave} disabled={!changed || !canManage}>{changed ? 'Save templates' : 'Saved'}</Button>
        </div>
      </SettingsSectionCard>

      {/* K4 — Build a package for a client / enquiry */}
      <SettingsSectionCard title="Build a package for a client / enquiry" description="Pick the services, choose a tier, and turn it into a quotation or start the service.">
        <div className="grid gap-3 sm:grid-cols-2 mb-4">
          <div>
            <label className="block text-xs font-semibold text-text-muted mb-1">Client (optional)</label>
            <select value={buildClientId} onChange={(e) => setBuildClientId(e.target.value)}
              className="w-full p-2 bg-bg-base dark:bg-bg-muted border border-border-base dark:border-border-muted rounded-md text-sm">
              <option value="">Just a quote / enquiry</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        </div>

        {/* Pick services + tier */}
        <div className="space-y-2">
          {templates.map((t) => {
            const tier = picked[t.id];
            return (
              <div key={t.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border-base dark:border-border-muted px-3 py-2">
                <label className="flex items-center gap-2 flex-1 min-w-[160px] cursor-pointer">
                  <input type="checkbox" checked={!!tier} onChange={(e) => setPicked((p) => { const n = { ...p }; if (e.target.checked) n[t.id] = 'business'; else delete n[t.id]; return n; })} className="h-4 w-4" />
                  <span className="text-sm font-semibold">{t.name}</span>
                  <span className="text-[11px] text-text-muted">{t.billing === 'Monthly' ? '/month' : 'one-time'}</span>
                </label>
                {tier && (
                  <div className="flex items-center gap-1">
                    {TIERS.map(({ key, label }) => (
                      <button key={key} type="button" onClick={() => setPicked((p) => ({ ...p, [t.id]: key }))}
                        className={`px-2 py-1 rounded text-xs font-semibold border ${tier === key ? 'border-premium-accent bg-premium-accent/10 text-premium-accent' : 'border-border-base dark:border-border-muted text-text-muted'}`}>
                        {label}
                      </button>
                    ))}
                    <span className="ml-2 text-sm font-bold">{inr(priceTier(t.rows, tier, rates).price)}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {build.lines.length > 0 && (
          <>
            {/* Bundle discount */}
            <div className="mt-4 flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-[11px] text-text-muted mb-1">Bundle discount (₹)</label>
                <input type="number" value={bundleAmt} onChange={(e) => setBundleAmt(e.target.value)} placeholder="0"
                  className="w-28 bg-bg-base dark:bg-bg-muted border border-border-base dark:border-border-muted rounded px-2 py-1.5 text-sm" />
              </div>
              <div className="flex gap-1">
                {(['Monthly', 'One-Time'] as const).map((b) => (
                  <button key={b} type="button" onClick={() => setBundleOn(b)}
                    className={`px-2.5 py-1.5 rounded text-xs font-semibold border ${bundleOn === b ? 'border-premium-accent bg-premium-accent/10 text-premium-accent' : 'border-border-base dark:border-border-muted text-text-muted'}`}>
                    off {b.toLowerCase()}
                  </button>
                ))}
              </div>
            </div>

            {/* Totals */}
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-bg-base dark:bg-bg-muted border border-border-base dark:border-border-muted p-3">
                {build.monthlyGross > 0 && <div className="flex justify-between text-sm"><span className="text-text-muted">Monthly</span><span className="font-bold">{inr(build.monthlyNet)}/mo</span></div>}
                {build.oneTimeGross > 0 && <div className="flex justify-between text-sm mt-1"><span className="text-text-muted">One-time</span><span className="font-bold">{inr(build.oneTimeNet)}</span></div>}
                <p className="text-[11px] text-text-muted mt-1">Before GST. Ad budget, domain, hosting and paid tools are extra (client pays directly).</p>
              </div>
              <div className="rounded-xl border border-border-base dark:border-border-muted p-3 text-xs">
                <div className="flex justify-between"><span className="text-text-muted">Your cost</span><span>{inr(build.totalCost)}</span></div>
                <div className="flex justify-between mt-1"><span className="text-text-muted">Margin</span><span className={`font-semibold ${build.margin < rates.minMargin ? 'text-rose-600' : 'text-emerald-600'}`}>{pct(build.margin)}</span></div>
                {build.margin < rates.minMargin && <p className="mt-1 text-[11px] font-semibold text-rose-600">Below your minimum margin ({pct(rates.minMargin)}).</p>}
                <p className="text-[10px] text-text-muted mt-1">Internal only — never shown to the client.</p>
              </div>
            </div>

            {buildMsg && <p className="mt-3 text-sm font-semibold text-emerald-600">{buildMsg}</p>}

            <div className="mt-4 flex flex-wrap gap-2 justify-end">
              <Button variant="secondary" size="sm" disabled={!canManage} onClick={() => {
                const name = window.prompt('Save this package as (name to reuse later):', '');
                if (name === null) return;
                const pkg: SavedPackage = {
                  id: `pkg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                  name: name.trim() || 'Package',
                  clientId: buildClientId || undefined,
                  lines: build.lines.map((l) => ({ templateId: l.templateId, name: l.name, billing: l.billing, price: l.price })),
                  bundleDiscount: build.disc > 0 ? { amount: build.disc, on: bundleOn } : undefined,
                  createdAt: new Date().toISOString(),
                  createdBy: currentUserName || 'System',
                };
                const list = appSettings.packaging?.savedPackages ?? [];
                onSaveSettings({ ...appSettings, packaging: { ...(appSettings.packaging || {}), savedPackages: [pkg, ...list].slice(0, 200) } });
                setBuildMsg(`Saved package "${pkg.name}".`);
              }}>Save package</Button>

              {onCreateQuotation && (
                <Button variant="secondary" size="sm" disabled={!canManage} onClick={() => {
                  // Client-safe scope: service names + prices only (no hours/costs/margin).
                  const scope = build.lines.map((l) => `• ${l.name} — ${inr(l.price)}${l.billing === 'Monthly' ? ' / month' : ' (one-time)'}`).join('\n');
                  const totals = [
                    build.monthlyNet > 0 ? `Monthly: ${inr(build.monthlyNet)} / month` : '',
                    build.oneTimeNet > 0 ? `One-time: ${inr(build.oneTimeNet)}` : '',
                  ].filter(Boolean).join('\n');
                  const content = [
                    'Scope of work:', scope, '', totals, '',
                    'Prices are before GST. GST is charged as applicable.',
                    'Ad budget, domain, hosting and paid tools are extra and paid by the client directly.',
                    'Payment terms: as agreed. Valid for 15 days.',
                  ].join('\n');
                  const cname = clients.find((c) => c.id === buildClientId)?.name;
                  onCreateQuotation({ clientId: buildClientId || undefined, title: `Quotation${cname ? ` — ${cname}` : ''}`, content, budget: inr(build.totalNet) });
                  setBuildMsg('Draft quotation created — find it in Proposals.');
                }}>Make quotation</Button>
              )}

              {buildClientId && onUpdateClient && (
                <Button size="sm" disabled={!canManage} onClick={() => {
                  const client = clients.find((c) => c.id === buildClientId);
                  if (!client) return;
                  const now = new Date();
                  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
                  const dueDate = new Date(endOfMonth.getTime() - endOfMonth.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
                  const gst = getDocumentType(client) === 'GST Invoice';
                  const stamp = `${Date.now()}`;
                  const services: AgreedService[] = build.lines.map((l, i) => ({ id: `svc-${stamp}-${i}`, name: l.name, cost: l.price, billingType: l.billing, startDate: now.toISOString().slice(0, 10) }));
                  const reminders: BillReminder[] = build.lines.map((l, i) => ({ id: `br-${stamp}-${i}`, serviceName: l.name, amount: l.price, gst, billingType: l.billing, dueDate, createdAt: now.toISOString(), createdBy: currentUserName || 'System', status: 'open', lastMonth: now.toISOString().slice(0, 7) }));
                  onUpdateClient({ ...client, agreedServices: [...(client.agreedServices || []), ...services], billReminders: [...(client.billReminders || []), ...reminders] });
                  setBuildMsg(`Started ${services.length} service(s) for ${client.name} — see "Bills to make".`);
                }}>Start service for client</Button>
              )}
            </div>
          </>
        )}

        {build.lines.length === 0 && (
          <p className="mt-3 text-sm text-text-muted flex items-center gap-2"><Package className="w-4 h-4" /> Tick one or more services above to build a package.</p>
        )}
      </SettingsSectionCard>
    </div>
  );
};
