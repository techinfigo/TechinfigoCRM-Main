import React, { useEffect, useMemo, useState } from 'react';
import { Home, Target, Users, Calendar, BarChart3, FileText, Settings as SettingsIcon, ListChecks, Phone, Sun, Moon, ArrowLeft, ChevronDown, AlertTriangle, Loader2 } from 'lucide-react';
import type { Client, Lead } from '../../types';
import { getClientExtras, type ClientExtras } from '../../services/portal';

/**
 * Phase 4 — Clients workspace (Option C: teal band + cards, light & dark).
 * A self-contained shell shown instead of the agency layout when the workspace
 * switch is on "Clients". It shows ONLY the selected client's data. Module (a):
 * the menu + Client Dashboard. Other screens show "Coming soon" until built.
 */

type Screen = 'dashboard' | 'leads' | 'customers' | 'bookings' | 'followups' | 'team' | 'sources' | 'reports' | 'settings';

// Customer-module name by business category (Part E 6A).
const MEDICAL = ['clinic', 'hospital', 'dental', 'eye', 'diagnostics', 'medical'];
const SERVICE = ['realestate', 'coaching', 'agency', 'consultant', 'salon', 'gym', 'events', 'services', 'service'];
function customerWord(businessType?: string): string {
  const t = (businessType || 'general').toLowerCase();
  if (MEDICAL.includes(t)) return 'Patients';
  if (SERVICE.includes(t)) return 'Clients';
  return 'Customers';
}

const todayKey = () => new Date().toISOString().slice(0, 10);
const monthKey = () => new Date().toISOString().slice(0, 7);
const inr = (n: number) => '₹' + Math.round(n || 0).toLocaleString('en-IN');

interface Props {
  clients: Client[];
  clientLeads: Lead[];               // leads already filtered to the selected client (or all client leads)
  selectedClientId: string;          // 'all' or a client id
  onSelectClient: (id: string) => void;
  onBackToAgency: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export const ClientsWorkspace: React.FC<Props> = ({ clients, clientLeads, selectedClientId, onSelectClient, onBackToAgency, theme, onToggleTheme }) => {
  const [screen, setScreen] = useState<Screen>('dashboard');
  const [extras, setExtras] = useState<ClientExtras | null>(null);
  const [loadingExtras, setLoadingExtras] = useState(false);
  const [pickOpen, setPickOpen] = useState(false);

  const portalClients = useMemo(() => clients.filter((c) => c.portal?.enabled), [clients]);
  const client = clients.find((c) => c.id === selectedClientId);
  const isAll = selectedClientId === 'all';
  const businessType = extras?.businessType || client?.portal?.businessType || 'general';
  const custWord = customerWord(businessType);

  useEffect(() => {
    if (isAll) { setExtras(null); return; }
    let alive = true;
    setLoadingExtras(true);
    getClientExtras(selectedClientId)
      .then((r) => { if (alive) setExtras(r); })
      .catch(() => { if (alive) setExtras(null); })
      .finally(() => { if (alive) setLoadingExtras(false); });
    return () => { alive = false; };
  }, [selectedClientId, isAll]);

  // ---- Dashboard metrics (from the client's own leads + portal customers) ----
  const m = useMemo(() => {
    const leads = clientLeads;
    const tKey = todayKey();
    const mKey = monthKey();
    const stage = (l: Lead) => (l.clientStage || '').toLowerCase();
    const dateKeyFor = businessType === 'realestate' ? 'sitevisit' : businessType === 'coaching' ? 'demo' : 'appointment';
    const bookingDate = (l: Lead) => (l.details?.[dateKeyFor] || '').slice(0, 10);

    const callPending = leads.filter((l) => stage(l) === 'new' || (!l.clientStage && l.status === 'New Lead')).length;
    const followToday = leads.filter((l) => (l.nextFollowUpDateTime || '').slice(0, 10) === tKey).length;
    const apptToday = leads.filter((l) => bookingDate(l) === tKey).length;
    const apptUpcoming = leads.filter((l) => bookingDate(l) >= tKey).length;
    const notVisited = leads.filter((l) => { const d = bookingDate(l); return d && d < tKey && stage(l) !== 'converted'; }).length;

    const monthLeads = leads.filter((l) => (l.dateAdded || '').slice(0, 7) === mKey);
    const converted = leads.filter((l) => stage(l) === 'converted');
    const newToday = leads.filter((l) => (l.dateAdded || '').slice(0, 10) === tKey).length;
    const convRate = leads.length ? Math.round((converted.length / leads.length) * 100) : 0;

    // Sales & customers come from the portal (money lives there).
    const purchasesThisMonth = (extras?.customers || []).flatMap((c) => c.purchases || []).filter((p) => (p.date || '').slice(0, 7) === mKey);
    const salesMonth = purchasesThisMonth.reduce((t, p) => t + (p.amount || 0), 0);
    const customersCount = (extras?.customers || []).length;

    // Lead sources
    const bySrc = new Map<string, number>();
    for (const l of leads) { const s = (l.source || 'Other').trim() || 'Other'; bySrc.set(s, (bySrc.get(s) || 0) + 1); }
    const sources = [...bySrc.entries()].map(([source, count]) => ({ source, count })).sort((a, b) => b.count - a.count).slice(0, 5);

    // Alerts
    const alerts: string[] = [];
    if (callPending > 0) alerts.push(`${callPending} lead${callPending === 1 ? '' : 's'} not contacted yet`);
    if (notVisited > 0) alerts.push(`${notVisited} missed appointment${notVisited === 1 ? '' : 's'} to call back`);
    const overdueFu = leads.filter((l) => { const d = (l.nextFollowUpDateTime || '').slice(0, 10); return d && d < tKey; }).length;
    if (overdueFu > 0) alerts.push(`${overdueFu} follow-up${overdueFu === 1 ? '' : 's'} overdue`);

    return { total: leads.length, newToday, callPending, followToday, apptToday, apptUpcoming, notVisited, monthLeadsCount: monthLeads.length, converted: converted.length, convRate, salesMonth, customersCount, sources, alerts };
  }, [clientLeads, extras, businessType]);

  const bandName = isAll ? 'All clients' : (client?.name || 'Select a client');

  const menu: { id: Screen; label: string; Icon: React.ElementType; ready: boolean }[] = [
    { id: 'dashboard', label: 'Dashboard', Icon: Home, ready: true },
    { id: 'leads', label: 'Leads', Icon: Target, ready: false },
    { id: 'customers', label: custWord, Icon: Users, ready: false },
    { id: 'bookings', label: 'Bookings', Icon: Calendar, ready: false },
    { id: 'followups', label: 'Follow-ups', Icon: ListChecks, ready: false },
    { id: 'team', label: 'Team', Icon: Users, ready: false },
    { id: 'sources', label: 'Lead Sources', Icon: Phone, ready: false },
    { id: 'reports', label: 'Reports', Icon: BarChart3, ready: false },
    { id: 'settings', label: 'Settings', Icon: SettingsIcon, ready: false },
  ];

  const card = 'rounded-2xl bg-white dark:bg-[#002a2f] border border-black/5 dark:border-white/10 shadow-sm';
  const kpi = 'rounded-2xl bg-white dark:bg-[#002a2f] border-l-4 border-[#fcb632] shadow-sm px-4 py-3 text-center';
  const seclbl = 'text-[11px] font-extrabold uppercase tracking-wide text-[#5b7175] dark:text-slate-400 mb-2';

  return (
    <div className="fixed inset-0 z-40 flex font-sans bg-[#f1efe6] dark:bg-[#001418] text-[#001d21] dark:text-[#faf6ed]">
      {/* Left rail */}
      <aside className="w-[64px] md:w-[180px] shrink-0 bg-[#001d21] text-[#faf6ed] flex flex-col">
        <div className="h-14 flex items-center gap-2 px-3 border-b border-white/10">
          <span className="relative grid place-items-center w-6 h-6 rounded-full border-2 border-[#fcb632]"><span className="absolute top-[3px] w-[2px] h-2 bg-[#fcb632] rounded" /></span>
          <span className="hidden md:block font-black text-sm tracking-tight">TECH<span className="text-[#fcb632]">INFIGO</span></span>
        </div>
        <nav className="flex-1 py-2 overflow-y-auto">
          {menu.map(({ id, label, Icon, ready }) => (
            <button key={id} onClick={() => setScreen(id)} title={label}
              className={`w-full flex items-center gap-3 px-3 md:px-4 h-11 text-sm font-semibold transition
                ${screen === id ? 'bg-[#fcb632] text-[#001d21]' : 'text-[#faf6ed]/80 hover:bg-white/5'}`}>
              <Icon className="w-[18px] h-[18px] shrink-0" />
              <span className="hidden md:block truncate">{label}{!ready && <span className="ml-1 text-[9px] opacity-60">soon</span>}</span>
            </button>
          ))}
        </nav>
        <button onClick={onBackToAgency} className="flex items-center gap-2 px-3 md:px-4 h-12 text-xs font-bold text-[#faf6ed]/70 hover:bg-white/5 border-t border-white/10">
          <ArrowLeft className="w-4 h-4 shrink-0" /><span className="hidden md:block">My Agency</span>
        </button>
      </aside>

      {/* Main */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Teal band */}
        <div className="bg-[#001d21] text-[#faf6ed] px-4 md:px-6 py-3 flex items-center gap-3 rounded-b-2xl">
          <span className="text-[11px] md:text-xs font-extrabold tracking-wide text-[#fcb632]">⬢ CLIENTS WORKSPACE</span>
          <span className="hidden sm:block text-xs text-[#faf6ed]/55 font-semibold truncate">· {bandName}{!isAll && businessType ? ` · ${businessType}` : ''}</span>
          <div className="ml-auto flex items-center gap-2">
            {/* client switcher */}
            <div className="relative">
              <button onClick={() => setPickOpen((v) => !v)} className="inline-flex items-center gap-1.5 text-xs font-bold px-3 h-9 rounded-lg bg-white/10 border border-white/15 hover:bg-white/15">
                <span className="max-w-[140px] truncate">{bandName}</span><ChevronDown className="w-3.5 h-3.5" />
              </button>
              {pickOpen && (
                <div className="absolute right-0 mt-1 w-56 max-h-72 overflow-y-auto bg-white dark:bg-[#002a2f] text-[#001d21] dark:text-[#faf6ed] rounded-xl shadow-2xl border border-black/10 dark:border-white/10 z-50 py-1">
                  <button onClick={() => { onSelectClient('all'); setPickOpen(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold hover:bg-black/5 dark:hover:bg-white/5 ${isAll ? 'text-[#fcb632]' : ''}`}>All clients</button>
                  {portalClients.map((c) => (
                    <button key={c.id} onClick={() => { onSelectClient(c.id); setPickOpen(false); }} className={`w-full text-left px-3 py-2 text-sm hover:bg-black/5 dark:hover:bg-white/5 ${c.id === selectedClientId ? 'text-[#fcb632] font-bold' : ''}`}>
                      <span className="block truncate">{c.name}</span>
                      <span className="block text-[11px] opacity-60">{c.portal?.businessType || 'general'}</span>
                    </button>
                  ))}
                  {portalClients.length === 0 && <p className="px-3 py-2 text-xs opacity-60">No client has a portal yet.</p>}
                </div>
              )}
            </div>
            <button onClick={onToggleTheme} title="Light / dark" className="grid place-items-center w-9 h-9 rounded-lg bg-white/10 border border-white/15 hover:bg-white/15">
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          {isAll ? (
            <AllClientsLanding clients={portalClients} clientLeads={clientLeads} onSelectClient={onSelectClient} custWordFor={customerWord} />
          ) : !client ? (
            <EmptyState title="Pick a client" sub="Choose a client from the switcher above to see their CRM." />
          ) : screen !== 'dashboard' ? (
            <ComingSoon label={menu.find((x) => x.id === screen)?.label || ''} client={client.name} />
          ) : (
            <div className="max-w-5xl mx-auto space-y-5">
              {/* Today's work */}
              <div>
                <p className={seclbl}>Today&rsquo;s work</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <Kpi n={m.callPending} label="Call pending" cls={kpi} danger={m.callPending > 0} />
                  <Kpi n={m.followToday} label="Follow-ups" cls={kpi} />
                  <Kpi n={m.apptToday} label="Appointments" cls={kpi} />
                  <Kpi n={m.notVisited} label="Not Visited" cls={kpi} danger={m.notVisited > 0} />
                </div>
              </div>

              {/* Business this month */}
              <div>
                <p className={seclbl}>Business this month</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <Kpi n={m.monthLeadsCount} label="Leads" cls={kpi} />
                  <Kpi n={m.converted} label={custWord} cls={kpi} />
                  <Kpi text={loadingExtras ? '…' : inr(m.salesMonth)} label="Sales" cls={kpi} />
                  <Kpi text={`${m.convRate}%`} label="Conversion" cls={kpi} />
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                {/* Lead sources */}
                <div className={`${card} p-4`}>
                  <p className={seclbl}>Lead sources</p>
                  {m.sources.length === 0 ? <p className="text-sm text-[#5b7175] dark:text-slate-400">No leads yet.</p> : m.sources.map((s, i) => (
                    <div key={s.source} className={`flex items-center justify-between py-2 text-sm ${i < m.sources.length - 1 ? 'border-b border-black/5 dark:border-white/5' : ''}`}>
                      <span className="truncate">{s.source}</span>
                      <span className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full ${i === 0 ? 'bg-[#fcb632] text-[#001d21]' : 'bg-black/5 dark:bg-white/10'}`}>{s.count}</span>
                    </div>
                  ))}
                </div>

                {/* Alerts */}
                <div>
                  <p className={seclbl}>Alerts</p>
                  {m.alerts.length === 0 ? (
                    <div className={`${card} p-4 text-sm font-semibold text-emerald-600`}>✓ All clear today.</div>
                  ) : (
                    <div className="space-y-2">
                      {m.alerts.map((a, i) => (
                        <div key={i} className="rounded-2xl bg-white dark:bg-[#002a2f] border-l-4 border-[#ef4444] shadow-sm px-3.5 py-2.5 text-sm font-semibold text-[#b42121] dark:text-[#ffc9c9] flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 shrink-0" /> {a}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <p className="text-[11px] text-[#5b7175] dark:text-slate-500 text-center pt-2">Showing {client.name}&rsquo;s own CRM data only. Leads come from this client&rsquo;s pipeline; money &amp; {custWord.toLowerCase()} come from their portal.{loadingExtras && <span className="inline-flex items-center gap-1 ml-1"><Loader2 className="w-3 h-3 animate-spin" /> loading…</span>}</p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

const Kpi: React.FC<{ n?: number; text?: string; label: string; cls: string; danger?: boolean }> = ({ n, text, label, cls, danger }) => (
  <div className={cls}>
    <div className={`text-2xl font-black ${danger ? 'text-[#ef4444]' : 'text-[#001d21] dark:text-[#faf6ed]'}`}>{text ?? (n ?? 0)}</div>
    <div className="text-[11px] font-semibold text-[#5b7175] dark:text-slate-400 mt-0.5">{label}</div>
  </div>
);

const ComingSoon: React.FC<{ label: string; client: string }> = ({ label, client }) => (
  <EmptyState title={`${label} — coming soon`} sub={`We're building ${label} for the Clients workspace. For now, use ${client}'s portal or the My Agency screens.`} />
);

const EmptyState: React.FC<{ title: string; sub: string }> = ({ title, sub }) => (
  <div className="max-w-md mx-auto text-center py-16">
    <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#001d21]/5 dark:bg-white/5 grid place-items-center text-2xl">🧭</div>
    <h3 className="text-lg font-black">{title}</h3>
    <p className="text-sm text-[#5b7175] dark:text-slate-400 mt-1">{sub}</p>
  </div>
);

const AllClientsLanding: React.FC<{ clients: Client[]; clientLeads: Lead[]; onSelectClient: (id: string) => void; custWordFor: (t?: string) => string }> = ({ clients, clientLeads, onSelectClient }) => (
  <div className="max-w-4xl mx-auto">
    <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#5b7175] dark:text-slate-400 mb-3">All clients · {clients.length}</p>
    <div className="grid sm:grid-cols-2 gap-3">
      {clients.map((c) => {
        const n = clientLeads.filter((l) => l.clientId === c.id).length;
        const uncontacted = clientLeads.filter((l) => l.clientId === c.id && ((l.clientStage || '').toLowerCase() === 'new' || (!l.clientStage && l.status === 'New Lead'))).length;
        return (
          <button key={c.id} onClick={() => onSelectClient(c.id)} className="text-left rounded-2xl bg-white dark:bg-[#002a2f] border border-black/5 dark:border-white/10 shadow-sm p-4 hover:border-[#fcb632] transition">
            <div className="font-black text-[#001d21] dark:text-[#faf6ed] truncate">{c.name}</div>
            <div className="text-[11px] text-[#5b7175] dark:text-slate-400">{c.portal?.businessType || 'general'}</div>
            <div className="flex items-center gap-4 mt-3 text-sm">
              <span><b className="text-[#001d21] dark:text-[#faf6ed]">{n}</b> <span className="text-[#5b7175] dark:text-slate-400">leads</span></span>
              <span><b className={uncontacted > 0 ? 'text-[#ef4444]' : 'text-[#001d21] dark:text-[#faf6ed]'}>{uncontacted}</b> <span className="text-[#5b7175] dark:text-slate-400">to call</span></span>
            </div>
          </button>
        );
      })}
      {clients.length === 0 && <p className="text-sm text-[#5b7175] dark:text-slate-400">No client has a portal yet.</p>}
    </div>
  </div>
);
