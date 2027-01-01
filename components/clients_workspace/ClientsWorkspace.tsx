import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDismiss } from '../../hooks/useDismiss';
import { Home, Target, Users, Calendar, BarChart3, Settings as SettingsIcon, ListChecks, Phone, Sun, Moon, ArrowLeft, ChevronDown, ChevronLeft, AlertTriangle, Loader2, MessageCircle, RefreshCw, Trash2, ShieldCheck, Check, X, Lock } from 'lucide-react';
import type { Client, Lead, InterestTag } from '../../types';
import { getClientExtras, adminSetLeadStage, clientStageLabel, CLIENT_STAGE_IDS, LOST_REASONS, getPortalWebhook, setPortalRolePerms, setPortalRoleStages, setPortalFieldMap, emptyPortalTrash, type ClientExtras, type ClientStageId, type ClientCustomer } from '../../services/portal';
import { ClientPortalTab } from '../clients/ClientPortalTab';
import { leadPowersEnabled, templateAwareFieldsEnabled } from '../../phase2Flags';

/**
 * Phase 4 — Clients workspace (Option C: teal band + cards, light & dark).
 * A self-contained shell shown instead of the agency layout when the workspace
 * switch is on "Clients". It shows ONLY the selected client's data. Module (a):
 * the menu + Client Dashboard. Other screens show "Coming soon" until built.
 */

type Screen = 'dashboard' | 'leads' | 'customers' | 'bookings' | 'followups' | 'team' | 'sources' | 'reports' | 'access' | 'settings';

// Customer-module name by business category — kept identical to the portal's
// CUSTOMER_LABELS so the CRM and the client portal always show the same word.
const CUSTOMER_WORDS: Record<string, string> = {
  general: 'Customers',
  clinic: 'Patients',
  realestate: 'Buyers',
  coaching: 'Students',
  restaurant: 'Guests',
  retail: 'Customers',
  hotel: 'Guests',
};
// Extra aliases some clients may use, mapped to a sensible word.
const CUSTOMER_WORD_ALIASES: Record<string, string> = {
  hospital: 'Patients', dental: 'Patients', eye: 'Patients', diagnostics: 'Patients', medical: 'Patients',
  salon: 'Clients', gym: 'Members', agency: 'Clients', consultant: 'Clients', service: 'Clients', services: 'Clients', events: 'Clients',
  shop: 'Customers', showroom: 'Customers', travel: 'Guests',
};
function customerWord(businessType?: string): string {
  const t = (businessType || 'general').toLowerCase();
  return CUSTOMER_WORDS[t] || CUSTOMER_WORD_ALIASES[t] || 'Customers';
}

// Booking vocabulary by business type (clinic → appointment, real estate → site visit, coaching → demo).
function bookingWord(businessType?: string): { one: string; many: string } {
  const t = (businessType || 'general').toLowerCase();
  if (t === 'realestate') return { one: 'Site visit', many: 'Site visits' };
  if (t === 'coaching') return { one: 'Demo', many: 'Demos' };
  if (['clinic', 'hospital', 'dental', 'eye', 'diagnostics', 'medical'].includes(t)) return { one: 'Appointment', many: 'Appointments' };
  return { one: 'Booking', many: 'Bookings' };
}
function bookingDateKey(businessType?: string): string {
  const t = (businessType || 'general').toLowerCase();
  if (t === 'realestate') return 'sitevisit';
  if (t === 'coaching') return 'demo';
  return 'appointment';
}

// Part L (L1): what the interest-tag field is called, by business type.
function interestTagLabel(businessType?: string): { one: string; many: string } {
  const t = (businessType || 'general').toLowerCase();
  if (t === 'realestate') return { one: 'Property / Project', many: 'Properties / Projects' };
  if (t === 'coaching') return { one: 'Course', many: 'Courses' };
  if (['clinic', 'hospital', 'dental', 'eye', 'diagnostics', 'medical'].includes(t)) return { one: 'Treatment', many: 'Treatments' };
  // templateAwareFieldsV1 (#5): cover the remaining templates too, so the lead
  // tag label matches the business (Plan, Product, Booking) instead of the
  // generic default. Flag OFF keeps the old default for these.
  if (templateAwareFieldsEnabled()) {
    if (t === 'hotel') return { one: 'Plan / Package', many: 'Plans / Packages' };
    if (t === 'retail') return { one: 'Product', many: 'Products' };
    if (t === 'restaurant') return { one: 'Booking / Order', many: 'Bookings / Orders' };
    if (t === 'd2c') return { one: 'Product', many: 'Products' };
  }
  return { one: 'Product / Service', many: 'Products / Services' };
}
// A small fixed palette for new tags.
const TAG_COLORS = ['#fcb632', '#10b981', '#3b82f6', '#ef4444', '#a855f7', '#ec4899', '#14b8a6', '#f97316'];

// L1-c: find the first active tag whose keyword appears in a lead's source / name / company / notes.
function autoTagFor(lead: Lead, tags: InterestTag[]): string | null {
  const hay = `${lead.source || ''} ${lead.name || ''} ${lead.companyName || ''} ${lead.notes || ''}`.toLowerCase();
  for (const t of tags) {
    if (!t.active) continue;
    for (const kw of t.matchKeywords || []) {
      const k = kw.trim().toLowerCase();
      if (k && hay.includes(k)) return t.id;
    }
  }
  return null;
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
  onUpdateLead: (lead: Lead) => void;        // update a client lead locally after a stage change
  onSyncClient: (clientId: string) => void;  // push the client's latest data to the portal
  onAddLead: (data: { clientId: string; name: string; phone: string; source: string }) => void; // quick-add a lead
  onUpdateClient?: (client: Client) => void;  // L1: manage this client's interest tags
}

// internal stage id of a client lead (default 'new' when unset).
const stageIdOf = (l: Lead): ClientStageId => {
  const s = (l.clientStage || '').toLowerCase();
  return (CLIENT_STAGE_IDS as readonly string[]).includes(s) ? (s as ClientStageId) : 'new';
};

export const ClientsWorkspace: React.FC<Props> = ({ clients, clientLeads, selectedClientId, onSelectClient, onBackToAgency, theme, onToggleTheme, onUpdateLead, onSyncClient, onAddLead, onUpdateClient }) => {
  const [screen, setScreen] = useState<Screen>('dashboard');
  const [query, setQuery] = useState('');
  const [bellOpen, setBellOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [extras, setExtras] = useState<ClientExtras | null>(null);
  const [loadingExtras, setLoadingExtras] = useState(false);
  const [pickOpen, setPickOpen] = useState(false);
  const [railOpen, setRailOpen] = useState(true);
  // J1: close the band menus on outside tap / Escape / scroll.
  const bellRef = useRef<HTMLDivElement>(null);
  const pickRef = useRef<HTMLDivElement>(null);
  const closeBell = useCallback(() => setBellOpen(false), []);
  const closePick = useCallback(() => setPickOpen(false), []);
  useDismiss(bellRef, bellOpen, closeBell, true);
  useDismiss(pickRef, pickOpen, closePick, true);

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

    // Phase 8a: conversion funnel (cumulative — reached this stage or beyond, by current stage).
    const rankOf = (l: Lead) => { const s = stage(l); return s === 'converted' ? 3 : s === 'interested' ? 2 : s === 'contacted' ? 1 : s === 'lost' ? -1 : 0; };
    const funnel = {
      total: leads.length,
      contacted: leads.filter((l) => rankOf(l) >= 1).length,
      visit: leads.filter((l) => rankOf(l) >= 2).length,
      booked: leads.filter((l) => rankOf(l) >= 3).length,
      lost: leads.filter((l) => stage(l) === 'lost').length,
    };

    // Sales & customers come from the portal (money lives there).
    const purchasesThisMonth = (extras?.customers || []).flatMap((c) => c.purchases || []).filter((p) => (p.date || '').slice(0, 7) === mKey);
    const salesMonth = purchasesThisMonth.reduce((t, p) => t + (p.amount || 0), 0);
    const salesTotal = (extras?.customers || []).reduce((t, c) => t + (c.total || 0), 0);
    const customersCount = (extras?.customers || []).length;
    const revPerLead = leads.length ? Math.round(salesTotal / leads.length) : 0;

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

    return { total: leads.length, newToday, callPending, followToday, apptToday, apptUpcoming, notVisited, monthLeadsCount: monthLeads.length, converted: converted.length, convRate, salesMonth, salesTotal, revPerLead, customersCount, sources, alerts, funnel };
  }, [clientLeads, extras, businessType]);

  // Dashboard chart (last 7 months) + recent activity, from this client's leads.
  const dash = useMemo(() => {
    const now = new Date();
    const months = Array.from({ length: 7 }, (_, k) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (6 - k), 1);
      return { label: d.toLocaleDateString('en-IN', { month: 'short' }), key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, leads: 0, conv: 0 };
    });
    const idx: Record<string, { label: string; key: string; leads: number; conv: number }> = {};
    months.forEach((mo) => { idx[mo.key] = mo; });
    const isConv = (l: Lead) => l.clientStage === 'converted' || (l.status as string) === 'Converted' || (l.status as string) === 'Customer';
    clientLeads.forEach((l) => { const mo = idx[(l.dateAdded || '').slice(0, 7)]; if (mo) { mo.leads++; if (isConv(l)) mo.conv++; } });
    const maxV = Math.max(1, ...months.map((mo) => mo.leads));
    const recent = [...clientLeads].sort((a, b) => (b.dateAdded || '').localeCompare(a.dateAdded || '')).slice(0, 5);
    const thisM = months[6]?.leads || 0, lastM = months[5]?.leads || 0;
    const leadDelta = lastM ? Math.round(((thisM - lastM) / lastM) * 100) : (thisM > 0 ? 100 : 0);
    const convDelta = (() => { const a = months[6]?.conv || 0, b = months[5]?.conv || 0; return b ? Math.round(((a - b) / b) * 100) : (a > 0 ? 100 : 0); })();
    return { months, maxV, recent, leadDelta, convDelta, leadSpark: months.map((mo) => mo.leads), convSpark: months.map((mo) => mo.conv) };
  }, [clientLeads]);

  const [stageBusy, setStageBusy] = useState<string | null>(null);
  const changeStage = async (lead: Lead, toId: ClientStageId, extra?: { reason?: string; convert?: { amount: number; date: string; item?: string } }) => {
    if (isAll) return;
    const label = clientStageLabel(businessType, toId);
    setStageBusy(lead.id);
    onUpdateLead({ ...lead, clientStage: toId, clientStageAt: new Date().toISOString(), ...(extra?.reason ? { lostReason: extra.reason } : {}) });
    try {
      await adminSetLeadStage(selectedClientId, lead.id, label, extra?.reason, extra?.convert);
      onSyncClient(selectedClientId);
      getClientExtras(selectedClientId).then(setExtras).catch(() => {});
    } catch { /* optimistic update stays; next sync reconciles */ }
    setStageBusy(null);
  };

  const bandName = isAll ? 'All clients' : (client?.name || 'Select a client');

  const menu: { id: Screen; label: string; Icon: React.ElementType; ready: boolean; group: 'Main' | 'Manage' | 'Settings' }[] = [
    { id: 'dashboard', label: 'Dashboard', Icon: Home, ready: true, group: 'Main' },
    { id: 'leads', label: 'Leads', Icon: Target, ready: true, group: 'Main' },
    { id: 'customers', label: custWord, Icon: Users, ready: true, group: 'Main' },
    { id: 'bookings', label: bookingWord(businessType).many, Icon: Calendar, ready: true, group: 'Main' },
    { id: 'followups', label: 'Follow-ups', Icon: ListChecks, ready: true, group: 'Main' },
    { id: 'team', label: 'Team', Icon: Users, ready: true, group: 'Manage' },
    { id: 'sources', label: 'Lead Sources', Icon: Phone, ready: true, group: 'Manage' },
    { id: 'reports', label: 'Reports', Icon: BarChart3, ready: true, group: 'Manage' },
    { id: 'access', label: 'Access', Icon: ShieldCheck, ready: true, group: 'Settings' },
    { id: 'settings', label: 'Settings', Icon: SettingsIcon, ready: true, group: 'Settings' },
  ];

  const card = 'rounded-2xl bg-white dark:bg-[#002a2f] border border-black/5 dark:border-white/10 shadow-sm';
  const kpi = 'rounded-2xl bg-white dark:bg-[#002a2f] border border-black/5 dark:border-white/10 shadow-sm p-4';
  const seclbl = 'text-[11px] font-extrabold uppercase tracking-wide text-[#5b7175] dark:text-slate-400 mb-2';

  // Module (f): search filter across the current list.
  const q = query.trim().toLowerCase();
  const shownLeads = q ? clientLeads.filter((l) => (l.name || '').toLowerCase().includes(q) || (l.phone || '').toLowerCase().includes(q) || (l.source || '').toLowerCase().includes(q)) : clientLeads;
  const shownCustomers = q ? (extras?.customers || []).filter((c) => (c.name || '').toLowerCase().includes(q) || (c.phone || '').toLowerCase().includes(q)) : (extras?.customers || []);
  const searchable = ['leads', 'customers', 'bookings', 'followups'].includes(screen);
  const railLbl = railOpen ? 'hidden md:block' : 'hidden';          // show labels only when rail open
  const railCnt = railOpen ? 'hidden md:grid' : 'hidden';           // show counts only when rail open

  return (
    <div className="fixed inset-0 z-40 flex font-sans bg-[#f1efe6] dark:bg-[#001418] text-[#001d21] dark:text-[#faf6ed]">
      <style>{`
        .tf-sel{-webkit-appearance:none;appearance:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%235b7175' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 8px center;background-size:13px;padding-right:27px !important;cursor:pointer;font-weight:600;transition:border-color .15s, box-shadow .15s;}
        .dark .tf-sel{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23a3b5b7' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E");}
        .tf-sel:hover{border-color:rgba(252,182,50,.5);}
        .tf-sel:focus{outline:none;border-color:#fcb632;box-shadow:0 0 0 3px rgba(252,182,50,.22);}
        .tf-sel option{background:#fff;color:#001d21;font-weight:500;}
        .dark .tf-sel option{background:#002a2f;color:#faf6ed;}
      `}</style>
      {/* Left rail */}
      <aside className={`w-[64px] ${railOpen ? 'md:w-[208px]' : 'md:w-[64px]'} shrink-0 bg-[#001d21] text-[#faf6ed] flex flex-col transition-[width] duration-200`}>
        <div className={`h-14 flex items-center gap-2 px-3 md:px-4 border-b border-white/10 ${railOpen ? '' : 'md:justify-center'}`}>
          <button onClick={() => setRailOpen((v) => !v)} title={railOpen ? 'Minimize menu' : 'Expand menu'} className="relative grid place-items-center w-7 h-7 rounded-full border-2 border-[#fcb632] shrink-0 hover:bg-white/5" aria-label="Toggle menu">
            <span className="absolute top-[4px] w-[2px] h-2 bg-[#fcb632] rounded" />
          </button>
          <span className={`${railLbl} min-w-0 flex-1 font-black text-sm tracking-tight truncate`}>TECH<span className="text-[#fcb632]">INFIGO</span></span>
          <button onClick={() => setRailOpen((v) => !v)} title="Minimize menu" className={`${railOpen ? 'hidden md:grid' : 'hidden'} shrink-0 place-items-center w-7 h-7 rounded-lg text-[#faf6ed]/55 hover:bg-white/10 hover:text-[#faf6ed]`}>
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
        {/* Client card */}
        {!isAll && client && (
          <button onClick={() => { setBellOpen(false); setPickOpen((v) => !v); }} title={client.name} className="m-2 md:m-3 flex items-center gap-2.5 rounded-xl bg-[#002a2f] px-2.5 py-2 text-left hover:bg-[#033239] transition focus:outline-none focus-visible:outline-none">
            <span className="w-8 h-8 md:w-[34px] md:h-[34px] rounded-[9px] bg-[#fcb632] text-[#001d21] grid place-items-center font-black text-[13px] shrink-0 mx-auto md:mx-0">{client.name.charAt(0).toUpperCase()}</span>
            <span className={`${railLbl} min-w-0 flex-1`}>
              <span className="block text-[13px] font-bold leading-tight truncate text-white">{client.name}</span>
              <span className="block text-[10.5px] text-[#faf6ed]/50 capitalize truncate">{businessType} · Agra</span>
            </span>
            <ChevronDown className={`${railLbl} w-3.5 h-3.5 text-[#faf6ed]/40 shrink-0`} />
          </button>
        )}
        <nav className="flex-1 py-1.5 overflow-y-auto">
          {(['Main', 'Manage', 'Settings'] as const).map((grp) => (
            <div key={grp}>
              <div className={`${railLbl} text-[10px] font-bold tracking-[0.12em] uppercase text-[#faf6ed]/35 px-4 pt-3.5 pb-1.5`}>{grp}</div>
              {menu.filter((x) => x.group === grp).map(({ id, label, Icon, ready }) => {
                const counts: Partial<Record<Screen, number>> = { leads: clientLeads.length, customers: (extras?.customers || []).length, bookings: m.apptToday, followups: m.followToday };
                const c = counts[id];
                return (
                  <button key={id} onClick={() => setScreen(id)} title={label}
                    className={`relative w-full flex items-center gap-2.5 px-3 ${railOpen ? 'md:px-4' : 'md:px-3 md:justify-center'} h-[38px] text-[13px] transition
                      ${screen === id ? 'bg-[#fcb632] text-[#001d21] font-semibold' : 'text-[#faf6ed]/80 font-medium hover:bg-white/5'}`}>
                    <span className="w-5 flex items-center justify-center shrink-0"><Icon className="w-[17px] h-[17px]" /></span>
                    <span className={`${railLbl} truncate flex-1 text-left`}>{label}{!ready && <span className="ml-1 text-[9px] opacity-60">soon</span>}</span>
                    {typeof c === 'number' && c > 0 && <span className={`${railCnt} place-items-center min-w-[20px] h-5 text-[11px] font-bold px-1.5 rounded-full ${screen === id ? 'bg-[#001d21]/15 text-[#001d21]' : 'bg-white/8 text-[#faf6ed]/60'}`}>{c}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
        <button onClick={onBackToAgency} title="Back to My Agency" className={`flex items-center gap-2.5 px-3 ${railOpen ? 'md:px-4' : 'md:px-3 md:justify-center'} h-12 text-xs font-semibold text-[#faf6ed]/70 hover:bg-white/5 border-t border-white/10`}>
          <span className="w-5 flex items-center justify-center shrink-0"><ArrowLeft className="w-4 h-4" /></span><span className={railLbl}>Back to My Agency</span>
        </button>
      </aside>

      {/* Main */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Teal band */}
        <div className="bg-[#001d21] text-[#faf6ed] px-4 md:px-6 py-3 flex items-center gap-3 rounded-b-2xl">
          <span className="text-[11px] md:text-xs font-extrabold tracking-wide text-[#fcb632]">⬢ CLIENT CRM</span>
          <span className="hidden lg:block text-xs text-[#faf6ed]/55 font-semibold truncate">· {bandName}{!isAll ? ` / ${menu.find((x) => x.id === screen)?.label || 'Dashboard'}` : ''}</span>

          {/* Search (on list screens, one client selected) */}
          {!isAll && client && searchable && (
            <div className="relative ml-2 hidden sm:block">
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, phone…"
                className="w-40 md:w-56 text-xs font-semibold rounded-lg bg-white/10 border border-white/15 placeholder-[#faf6ed]/40 text-[#faf6ed] pl-3 pr-7 h-9 focus:outline-none focus:bg-white/15" />
              {query && <button onClick={() => setQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-[#faf6ed]/60 text-sm">×</button>}
            </div>
          )}

          <div className="ml-auto flex items-center gap-2">
            {/* Quick-add lead */}
            {!isAll && client && (
              <button onClick={() => setAddOpen(true)} className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 h-9 rounded-lg bg-[#fcb632] text-[#001d21] hover:brightness-105">
                <span className="text-base leading-none">+</span><span className="hidden md:block">Add lead</span>
              </button>
            )}
            {/* Notifications bell */}
            {!isAll && client && (
              <div className="relative" ref={bellRef}>
                <button onClick={() => { setPickOpen(false); setBellOpen((v) => !v); }} title="Alerts" className="relative grid place-items-center w-9 h-9 rounded-lg bg-white/10 border border-white/15 hover:bg-white/15">
                  <AlertTriangle className="w-4 h-4" />
                  {m.alerts.length > 0 && <span className="absolute -top-1 -right-1 grid place-items-center min-w-[16px] h-4 px-1 rounded-full bg-[#ef4444] text-white text-[9px] font-black">{m.alerts.length}</span>}
                </button>
                {bellOpen && (
                  <div className="absolute right-0 mt-1 w-64 bg-white dark:bg-[#002a2f] text-[#001d21] dark:text-[#faf6ed] rounded-xl shadow-2xl border border-black/10 dark:border-white/10 z-50 p-2">
                    <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#5b7175] dark:text-slate-400 px-2 py-1">Needs attention</p>
                    {m.alerts.length === 0 ? (
                      <p className="px-2 py-3 text-sm text-[#5b7175] dark:text-slate-400">All clear 👍 Nothing pending.</p>
                    ) : m.alerts.map((a, i) => (
                      <button key={i} onClick={() => { setBellOpen(false); if (/contact|call/i.test(a)) setScreen('leads'); else if (/appointment|visit/i.test(a)) setScreen('bookings'); else setScreen('followups'); }}
                        className="w-full text-left flex items-start gap-2 px-2 py-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 text-sm">
                        <span className="mt-0.5 w-1.5 h-1.5 rounded-full bg-[#ef4444] shrink-0" /> <span>{a}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {/* client switcher */}
            <div className="relative" ref={pickRef}>
              <button onClick={() => { setBellOpen(false); setPickOpen((v) => !v); }} className="inline-flex items-center gap-1.5 text-xs font-bold px-3 h-9 rounded-lg bg-white/10 border border-white/15 hover:bg-white/15">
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
          {isAll && screen === 'dashboard' ? (
            <AllClientsLanding clients={portalClients} clientLeads={clientLeads} onSelectClient={onSelectClient} custWordFor={customerWord} />
          ) : isAll ? (
            <EmptyState title="Pick one client" sub={`Choose a client from the switcher above to see their ${menu.find((x) => x.id === screen)?.label || 'data'}. "All clients" shows the overview on the Dashboard.`} />
          ) : !client ? (
            <EmptyState title="Pick a client" sub="Choose a client from the switcher above to see their CRM." />
          ) : screen === 'leads' ? (
            <LeadsScreen leads={shownLeads} businessType={businessType} custWord={custWord} metrics={m} onChangeStage={changeStage} busyId={stageBusy} tagDefs={client?.interestTagDefs || []} onUpdateLead={onUpdateLead} />
          ) : screen === 'customers' ? (
            <CustomersScreen customers={shownCustomers} custWord={custWord} loading={loadingExtras} />
          ) : screen === 'bookings' ? (
            <BookingsScreen leads={shownLeads} businessType={businessType} />
          ) : screen === 'followups' ? (
            <FollowupsScreen leads={shownLeads} />
          ) : screen === 'team' ? (
            <TeamScreen members={extras?.members || []} loading={loadingExtras} clientName={client.name} />
          ) : screen === 'access' ? (
            <AccessScreen client={client} businessType={businessType} members={extras?.members || []} loading={loadingExtras} onUpdateClient={onUpdateClient} />
          ) : screen === 'sources' ? (
            <LeadSourcesScreen leads={clientLeads} custWord={custWord} clientId={client.id} />
          ) : screen === 'reports' ? (
            <ReportsScreen metrics={m} businessType={businessType} custWord={custWord} clientName={client.name} clientLeads={clientLeads} tagDefs={client.interestTagDefs || []} />
          ) : screen === 'settings' ? (
            <SettingsScreen client={client} businessType={businessType} stageV2={!!extras?.stageV2} membersCount={(extras?.members || []).length} customersCount={(extras?.customers || []).length} custWord={custWord} onSync={() => onSyncClient(client.id)} clientLeads={clientLeads} onUpdateClient={onUpdateClient} trashedCount={extras?.trashedCount || 0} onReloadExtras={() => getClientExtras(client.id).then(setExtras).catch(() => {})} />
          ) : screen !== 'dashboard' ? (
            <ComingSoon label={menu.find((x) => x.id === screen)?.label || ''} client={client.name} />
          ) : (
            /* J2: premium Clients dashboard (Option B — command grid). Same data, polished look. */
            <div className="w-full">
              {/* Header band */}
              <div className="flex items-center justify-between gap-3 flex-wrap mb-6">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-[13px] bg-[#fcb632] text-[#001d21] grid place-items-center font-black text-lg shrink-0">{client.name.charAt(0).toUpperCase()}</div>
                  <div>
                    <div className="text-[22px] font-extrabold text-[#001d21] dark:text-white tracking-tight leading-tight">{client.name}</div>
                    <div className="text-[12px] text-[#5b7175] dark:text-slate-400 font-medium capitalize">{businessType} · Client CRM</div>
                  </div>
                </div>
                <div className="rounded-full bg-white dark:bg-[#002a2f] border border-black/5 dark:border-white/10 px-4 py-2 text-[13px] font-semibold text-[#001d21] dark:text-[#faf6ed]">This month · <span className="text-[#c88a00] dark:text-[#fcb632]">{new Date().toLocaleDateString('en-IN', { month: 'long' })}</span></div>
              </div>

              {/* Alert strip (uncontacted leads etc.) */}
              {m.alerts.length > 0 && (
                <div className="mb-4 flex flex-wrap gap-x-5 gap-y-1.5 rounded-xl bg-[#ef4444]/[0.07] border border-[#ef4444]/25 px-4 py-2.5 text-[13px] font-semibold text-[#b42121] dark:text-[#ffc9c9]">
                  {m.alerts.map((a, i) => <span key={i} className="inline-flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-[#ef4444] shrink-0" />{a}</span>)}
                </div>
              )}

              {/* KPI row */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 mb-4">
                <BTile label="Total leads" value={m.total} Icon={Target} delta={dash.leadDelta} deltaNote=" vs last mo" />
                <BTile label="Call pending" value={m.callPending} hot={m.callPending > 0} Icon={Phone} />
                <BTile label={custWord} value={m.converted} Icon={Check} delta={dash.convDelta} deltaNote=" vs last mo" />
                <BTile label="Business this month" value={loadingExtras ? '…' : inr(m.salesMonth)} accent Icon={BarChart3} spark={dash.convSpark} />
              </div>

              {/* Chart + pipeline */}
              <div className="grid lg:grid-cols-[1.6fr_1fr] gap-4 mb-4">
                <div className={`${card} p-5`}>
                  <div className="flex items-center justify-between mb-5">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#5b7175] dark:text-slate-400">Leads vs {custWord}</span>
                    <div className="flex gap-4 text-[11px] font-semibold text-[#5b7175] dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#fcb632]" />Leads</span>
                      <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#9ec3ff]" />{custWord}</span>
                    </div>
                  </div>
                  <div className="flex items-end gap-3 h-[150px]">
                    {dash.months.map((mo) => (
                      <div key={mo.key} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                        <div className="flex gap-[3px] items-end h-full w-full justify-center">
                          <span className="w-[10px] rounded-t-[3px] bg-[#fcb632]" style={{ height: `${Math.max(3, (mo.leads / dash.maxV) * 100)}%` }} title={`${mo.leads} leads`} />
                          <span className="w-[10px] rounded-t-[3px] bg-[#9ec3ff]" style={{ height: `${Math.max(3, (mo.conv / dash.maxV) * 100)}%` }} title={`${mo.conv} converted`} />
                        </div>
                        <span className="text-[10.5px] text-[#8a8f88] dark:text-slate-500 font-semibold">{mo.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className={`${card} p-5`}>
                  <SecLabel>Pipeline</SecLabel>
                  <BFunnel m={m} />
                </div>
              </div>

              {/* Recent activity + sources */}
              <div className="grid lg:grid-cols-[1.6fr_1fr] gap-4">
                <div className={`${card} p-5`}>
                  <SecLabel>Recent activity</SecLabel>
                  {dash.recent.length === 0 ? <p className="text-sm text-[#5b7175] dark:text-slate-400">No leads yet.</p> : dash.recent.map((l, i) => {
                    const tg = l.interestTags?.[0] ? (client.interestTagDefs || []).find((t) => t.id === l.interestTags![0])?.name : '';
                    return (
                      <div key={l.id} className={`flex items-start gap-3 py-2.5 ${i < dash.recent.length - 1 ? 'border-b border-black/5 dark:border-white/5' : ''}`}>
                        <span className="w-2 h-2 rounded-full bg-[#fcb632] mt-1.5 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="text-[13px] text-[#001d21] dark:text-[#faf6ed]"><span className="font-bold">{l.name || 'Lead'}</span> — {l.source || 'Enquiry'}{tg ? ` · ${tg}` : ''}</div>
                          <div className="text-[11px] text-[#8a8f88] dark:text-slate-500">{niceDate(l.dateAdded)}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className={`${card} p-5`}>
                  <SecLabel>Lead sources</SecLabel>
                  {m.sources.length === 0 ? <p className="text-sm text-[#5b7175] dark:text-slate-400">No leads yet.</p> : m.sources.map((s, i) => (
                    <div key={s.source} className={`flex items-center justify-between py-2.5 text-sm font-medium ${i < m.sources.length - 1 ? 'border-b border-black/5 dark:border-white/5' : ''}`}>
                      <span className="truncate text-[#001d21] dark:text-[#faf6ed]">{s.source}</span>
                      <span className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full ${i === 0 ? 'bg-[#fcb632] text-[#001d21]' : 'bg-black/5 dark:bg-white/10 text-[#001d21] dark:text-[#faf6ed]'}`}>{s.count}</span>
                    </div>
                  ))}
                </div>
              </div>

              <p className="text-[11px] text-[#5b7175] dark:text-slate-500 text-center pt-5">Showing {client.name}&rsquo;s own CRM data only.{loadingExtras && <span className="inline-flex items-center gap-1 ml-1"><Loader2 className="w-3 h-3 animate-spin" /> loading…</span>}</p>
            </div>
          )}
        </main>
      </div>

      {/* Quick-add lead modal */}
      {addOpen && client && (
        <QuickAddLead clientName={client.name} onCancel={() => setAddOpen(false)} onSave={(d) => { onAddLead({ clientId: client.id, ...d }); setAddOpen(false); setScreen('leads'); }} />
      )}
    </div>
  );
};

const Kpi: React.FC<{ n?: number; text?: string; label: string; cls: string; danger?: boolean }> = ({ n, text, label, cls, danger }) => (
  <div className={cls}>
    <div className="text-[12px] font-semibold text-[#5b7175] dark:text-slate-400">{label}</div>
    <div className={`text-[28px] leading-none font-extrabold mt-2 ${danger ? 'text-[#ef4444]' : 'text-[#001d21] dark:text-[#faf6ed]'}`}>{text ?? (n ?? 0)}</div>
  </div>
);

// J2 (Option B) — premium dashboard building blocks (light + dark polished).
const SecLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="flex items-center gap-2.5 mb-3">
    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#5b7175] dark:text-slate-400">{children}</span>
    <span className="flex-1 h-px bg-black/5 dark:bg-white/10" />
  </div>
);

const BTile: React.FC<{ label: string; value: React.ReactNode; hot?: boolean; Icon?: React.ElementType; accent?: boolean; delta?: number; deltaNote?: string; spark?: number[] }> = ({ label, value, hot, Icon, accent, delta, deltaNote, spark }) => {
  const sparkMax = spark && spark.length ? Math.max(1, ...spark) : 1;
  return (
  <div className={`rounded-2xl border shadow-sm p-4 ${hot ? 'border-[#fcb632]/60 bg-[#fcb632]/[0.07] dark:bg-[#fcb632]/10' : accent ? 'border-[#fcb632]/40 bg-gradient-to-br from-[#fff7e6] to-white dark:from-[#0b3b34] dark:to-[#002a2f]' : 'border-black/5 dark:border-white/10 bg-white dark:bg-[#002a2f]'}`}>
    <div className="flex items-center justify-between gap-2">
      <div className="text-[12px] font-semibold text-[#5b7175] dark:text-slate-400">{label}</div>
      {Icon && <span className={`w-7 h-7 rounded-lg grid place-items-center shrink-0 ${accent ? 'bg-[#fcb632]/25' : hot ? 'bg-[#ef4444]/12' : 'bg-[#fcb632]/12'}`}><Icon className={`w-3.5 h-3.5 ${hot ? 'text-[#dc2626]' : 'text-[#c88a00] dark:text-[#fcb632]'}`} /></span>}
    </div>
    <div className={`text-[30px] leading-none font-extrabold mt-2 ${hot ? 'text-[#dc2626] dark:text-[#ff9a8f]' : accent ? 'text-[#a9730f] dark:text-[#fcb632]' : 'text-[#001d21] dark:text-[#faf6ed]'}`}>{value}</div>
    {typeof delta === 'number' && (
      <div className={`mt-2 text-[11.5px] font-bold inline-flex items-center gap-1 ${delta > 0 ? 'text-[#16A34A]' : delta < 0 ? 'text-[#DC2626]' : 'text-[#8a9ca0]'}`}>{delta > 0 ? '▲' : delta < 0 ? '▼' : '—'} {delta !== 0 ? `${Math.abs(delta)}%` : 'flat'}{deltaNote && <span className="font-medium text-[#8a9ca0] dark:text-slate-500">{deltaNote}</span>}</div>
    )}
    {spark && spark.length > 0 && (
      <div className="mt-2.5 flex items-end gap-[3px] h-5">
        {spark.map((v, i) => <span key={i} className="flex-1 rounded-t-[2px] bg-[#fcb632]/55" style={{ height: `${Math.max(8, (v / sparkMax) * 100)}%` }} />)}
      </div>
    )}
  </div>
  );
};

const BFunnel: React.FC<{ m: Metrics }> = ({ m }) => {
  const f = m.funnel;
  const max = Math.max(1, f.total);
  const rows: [string, number, boolean][] = [
    ['All leads', f.total, false], ['Contacted', f.contacted, false],
    ['Visited', f.visit, false], ['Booked', f.booked, false], ['Lost', f.lost, true],
  ];
  return (
    <div className="space-y-3">
      {rows.map(([label, v, lost]) => (
        <div key={label} className="flex items-center gap-3">
          <span className="text-[13px] font-semibold w-[72px] shrink-0 text-[#001d21] dark:text-[#faf6ed]">{label}</span>
          <span className="flex-1 h-6 rounded-lg bg-black/[0.04] dark:bg-white/5 overflow-hidden">
            <i className={`block h-full rounded-lg ${lost ? 'bg-[#ef4444]/55' : 'bg-[#fcb632]'}`} style={{ width: `${Math.round((v / max) * 100)}%` }} />
          </span>
          <span className="text-[14px] font-extrabold w-7 text-right text-[#001d21] dark:text-white">{v}</span>
        </div>
      ))}
    </div>
  );
};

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

// ---------------- Leads screen: 6 cards + 5-stage board + stage change ----------------
type Metrics = { total: number; newToday: number; callPending: number; followToday: number; apptToday: number; apptUpcoming: number; notVisited: number; monthLeadsCount: number; converted: number; convRate: number; salesMonth: number; salesTotal: number; revPerLead: number; customersCount: number; sources: { source: string; count: number }[]; alerts: string[]; funnel: { total: number; contacted: number; visit: number; booked: number; lost: number } };

// Custom dropdown (not the plain native select) — styled button + a rounded popup
// menu with hover, colored dots and a checkmark. Menu is fixed-positioned so it is
// never clipped inside a table's overflow.
const NiceSelect: React.FC<{
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string; color?: string }[];
  disabled?: boolean;
  className?: string;
}> = ({ value, onChange, options, disabled, className }) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onDoc = (e: MouseEvent) => { if (btnRef.current && !btnRef.current.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    document.addEventListener('mousedown', onDoc);
    return () => { window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close); document.removeEventListener('mousedown', onDoc); };
  }, [open]);
  const toggle = () => {
    if (disabled) return;
    const r = btnRef.current?.getBoundingClientRect();
    if (r) { const w = Math.max(r.width, 160); let left = r.left; if (left + w > window.innerWidth - 8) left = window.innerWidth - 8 - w; setPos({ top: r.bottom + 4, left, width: w }); }
    setOpen((o) => !o);
  };
  const cur = options.find((o) => o.value === value) || options[0];
  return (
    <>
      <button ref={btnRef} type="button" onClick={toggle} disabled={disabled}
        className={`inline-flex items-center gap-2 rounded-lg border border-black/10 dark:border-white/15 bg-white dark:bg-[#002a2f] text-[#001d21] dark:text-[#faf6ed] hover:border-[#fcb632]/60 focus:outline-none transition disabled:opacity-50 ${open ? 'border-[#fcb632] ring-2 ring-[#fcb632]/25' : ''} ${className || 'h-9 px-3 text-[12.5px] font-semibold'}`}>
        {cur?.color && <span className="w-2 h-2 rounded-full shrink-0" style={{ background: cur.color }} />}
        <span className="truncate">{cur?.label ?? ''}</span>
        <ChevronDown className={`w-3.5 h-3.5 ml-auto shrink-0 text-[#8a9ca0] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && pos && (
        <div className="fixed z-[60] rounded-xl bg-white dark:bg-[#002a2f] border border-black/10 dark:border-white/15 shadow-2xl py-1 max-h-72 overflow-auto animate-[content-fade-in_.12s_ease-out]" style={{ top: pos.top, left: pos.left, minWidth: pos.width }}>
          {options.map((o) => (
            <button key={o.value} type="button" onClick={() => { onChange(o.value); setOpen(false); }}
              className={`w-full text-left px-3 py-2 text-[13px] flex items-center gap-2.5 transition ${o.value === value ? 'font-bold text-[#a9730f] dark:text-[#fcb632] bg-[#fcb632]/[0.08]' : 'text-[#001d21] dark:text-[#faf6ed] hover:bg-[#fcb632]/12'}`}>
              {o.color && <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: o.color }} />}
              <span className="truncate flex-1">{o.label}</span>
              {o.value === value && <Check className="w-3.5 h-3.5 shrink-0" />}
            </button>
          ))}
        </div>
      )}
    </>
  );
};

const LeadsScreen: React.FC<{ leads: Lead[]; businessType: string; custWord: string; metrics: Metrics; onChangeStage: (l: Lead, to: ClientStageId, extra?: { reason?: string; convert?: { amount: number; date: string; item?: string } }) => void; busyId: string | null; tagDefs?: InterestTag[]; onUpdateLead?: (lead: Lead) => void }> = ({ leads, businessType, custWord, metrics, onChangeStage, busyId, tagDefs = [], onUpdateLead }) => {
  const [convertFor, setConvertFor] = useState<Lead | null>(null);
  const [lostFor, setLostFor] = useState<Lead | null>(null);
  const [amt, setAmt] = useState(''); const [dt, setDt] = useState(todayKey()); const [item, setItem] = useState('');
  const [reason, setReason] = useState(LOST_REASONS[0]);
  // L1-b: property/treatment tag filter.
  const tagLabel = interestTagLabel(businessType);
  const activeTags = tagDefs.filter((t) => t.active);
  const tagById = (id: string) => tagDefs.find((t) => t.id === id);
  const [tagFilter, setTagFilter] = useState<string>(''); // '' all · '__untagged' · tag id
  const shown = leads.filter((l) => {
    if (!tagFilter) return true;
    if (tagFilter === '__untagged') return (l.interestTags || []).length === 0;
    return (l.interestTags || []).includes(tagFilter);
  });
  const setLeadTag = (l: Lead, tagId: string) => { if (onUpdateLead) onUpdateLead({ ...l, interestTags: tagId ? [tagId] : [] }); };
  // L1-c: one-click auto-tag of untagged leads using each tag's keywords.
  const untagged = leads.filter((l) => (l.interestTags || []).length === 0);
  const autoMatches = untagged.filter((l) => autoTagFor(l, tagDefs));
  const applyAutoTag = () => { if (!onUpdateLead) return; untagged.forEach((l) => { const tid = autoTagFor(l, tagDefs); if (tid) onUpdateLead({ ...l, interestTags: [tid] }); }); };

  // View + filters + pagination (mockup parity).
  const [view, setView] = useState<'table' | 'pipeline'>('table');
  const [stageFilter, setStageFilter] = useState<string>('');
  const [sourceFilter, setSourceFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const PER = 15;
  const sourceOptions = Array.from(new Set(leads.map((l) => l.source).filter(Boolean))) as string[];
  const filtered = shown.filter((l) => (!stageFilter || stageIdOf(l) === stageFilter) && (!sourceFilter || l.source === sourceFilter));
  const pageCount = Math.max(1, Math.ceil(filtered.length / PER));
  const pageSafe = Math.min(page, pageCount);
  const paged = view === 'table' ? filtered.slice((pageSafe - 1) * PER, pageSafe * PER) : filtered;
  const PRIO: Record<string, string> = { Hot: 'bg-[#DC2626]/12 text-[#DC2626]', Warm: 'bg-[#f59e0b]/16 text-[#b5770a]', Cold: 'bg-black/[0.06] dark:bg-white/10 text-[#5b7175] dark:text-slate-400' };
  const exportCsv = () => {
    const head = ['Name', 'Phone', 'Source', tagLabel.one, 'Priority', 'Stage', 'Added'];
    const esc = (s: string) => `"${String(s || '').replace(/"/g, '""')}"`;
    const rows = filtered.map((l) => [l.name, l.phone || '', l.source || '', (l.interestTags || []).map((t) => tagById(t)?.name).filter(Boolean).join(' / '), l.priority || '', clientStageLabel(businessType, stageIdOf(l)), niceDate(l.dateAdded)].map(esc).join(','));
    const blob = new Blob([[head.map(esc).join(','), ...rows].join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'leads.csv'; a.click(); URL.revokeObjectURL(a.href);
  };
  const onPick = (l: Lead, to: ClientStageId) => {
    if (to === 'converted') { setConvertFor(l); setAmt(''); setDt(todayKey()); setItem(''); return; }
    if (to === 'lost') { setLostFor(l); setReason(LOST_REASONS[0]); return; }
    onChangeStage(l, to);
  };
  // Cumulative funnel % per stage (reached this stage or beyond ÷ total), using
  // the SAME data the stage columns use so stages and funnel always match.
  const f = metrics.funnel;
  const reachedOf = (id: ClientStageId): number =>
    id === 'new' ? f.total : id === 'contacted' ? f.contacted : id === 'interested' ? f.visit : id === 'converted' ? f.booked : 0;
  const pctOf = (id: ClientStageId): number => (f.total ? Math.round((reachedOf(id) / f.total) * 100) : 0);

  return (
    <div className="w-full">
      <div className="mb-4">
        <h1 className="text-[20px] font-extrabold tracking-tight text-[#001d21] dark:text-white">Leads</h1>
        <p className="text-[12.5px] text-[#5b7175] dark:text-slate-400 font-medium mt-0.5">{metrics.total} leads{metrics.callPending > 0 ? ` · ${metrics.callPending} need a call` : ''}</p>
      </div>
      {/* Toolbar: view toggle + filters + export, one horizontal row */}
      <div className="flex flex-nowrap items-center gap-2 mb-3 overflow-x-auto">
        <div className="inline-flex rounded-xl bg-white dark:bg-[#002a2f] border border-black/10 dark:border-white/15 p-0.5 shadow-sm shrink-0">
          <button type="button" onClick={() => setView('table')} className={`px-3.5 py-1.5 rounded-lg text-[12.5px] font-bold ${view === 'table' ? 'bg-[#fcb632] text-[#001d21]' : 'text-[#5b7175] dark:text-slate-400'}`}>Table</button>
          <button type="button" onClick={() => setView('pipeline')} className={`px-3.5 py-1.5 rounded-lg text-[12.5px] font-bold ${view === 'pipeline' ? 'bg-[#fcb632] text-[#001d21]' : 'text-[#5b7175] dark:text-slate-400'}`}>Pipeline</button>
        </div>
        <div className="shrink-0"><NiceSelect value={stageFilter} onChange={(v) => { setStageFilter(v); setPage(1); }} className="h-9 px-3 text-[12.5px] font-semibold" options={[{ value: '', label: 'All stages' }, ...(CLIENT_STAGE_IDS as readonly ClientStageId[]).map((sid) => ({ value: sid, label: clientStageLabel(businessType, sid) }))]} /></div>
        <div className="shrink-0"><NiceSelect value={sourceFilter} onChange={(v) => { setSourceFilter(v); setPage(1); }} className="h-9 px-3 text-[12.5px] font-semibold max-w-[180px]" options={[{ value: '', label: 'All sources' }, ...sourceOptions.map((s) => ({ value: s, label: s }))]} /></div>
        {(stageFilter || sourceFilter) && <button type="button" onClick={() => { setStageFilter(''); setSourceFilter(''); setPage(1); }} className="h-9 shrink-0 px-3 rounded-lg text-[12px] font-bold text-[#5b7175] dark:text-slate-400 bg-black/5 dark:bg-white/5">Clear ✕</button>}
        <button type="button" onClick={exportCsv} className="ml-auto h-9 inline-flex items-center gap-1.5 rounded-lg border border-black/10 dark:border-white/15 bg-white dark:bg-[#002a2f] text-[12.5px] font-bold text-[#001d21] dark:text-[#faf6ed] px-3"><BarChart3 className="w-3.5 h-3.5" /> Export</button>
      </div>
      {activeTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <span className="text-[11px] font-bold text-[#5b7175] dark:text-slate-400">{tagLabel.one}:</span>
          <button type="button" onClick={() => setTagFilter('')} className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${tagFilter === '' ? 'bg-[#001d21] text-[#faf6ed] border-[#001d21] dark:bg-[#fcb632] dark:text-[#001d21] dark:border-[#fcb632]' : 'border-black/10 dark:border-white/15 text-[#5b7175]'}`}>All</button>
          {activeTags.map((t) => (
            <button key={t.id} type="button" onClick={() => setTagFilter(t.id)} className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border flex items-center gap-1.5 ${tagFilter === t.id ? 'border-transparent text-white' : 'border-black/10 dark:border-white/15'}`} style={tagFilter === t.id ? { background: t.color } : undefined}>
              <span className="w-2 h-2 rounded-full" style={{ background: t.color }} /> {t.name}
            </button>
          ))}
          <button type="button" onClick={() => setTagFilter('__untagged')} className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${tagFilter === '__untagged' ? 'bg-[#001d21] text-[#faf6ed] border-[#001d21] dark:bg-[#fcb632] dark:text-[#001d21]' : 'border-black/10 dark:border-white/15 text-[#5b7175]'}`}>Untagged{untagged.length ? ` · ${untagged.length}` : ''}</button>
          {onUpdateLead && autoMatches.length > 0 && (
            <button type="button" onClick={applyAutoTag} className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#fcb632] text-[#001d21] ml-auto">Auto-tag {autoMatches.length} by keyword</button>
          )}
        </div>
      )}
      {view === 'table' ? (
      <div className="rounded-2xl bg-white dark:bg-[#002a2f] border border-black/5 dark:border-white/10 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left">
            <thead>
              <tr className="text-[10.5px] font-extrabold uppercase tracking-wide text-[#8a9ca0] dark:text-slate-500 border-b border-black/5 dark:border-white/10 bg-black/[0.015] dark:bg-white/[0.02]">
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">{tagLabel.one}</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Stage</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((l) => (
                <tr key={l.id} className="border-b border-black/5 dark:border-white/5 last:border-0 hover:bg-black/[0.015] dark:hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-lg bg-[#fcb632]/15 text-[#a9730f] dark:text-[#fcb632] grid place-items-center font-bold text-xs shrink-0">{(l.name || '?').charAt(0).toUpperCase()}</span>
                      <div className="min-w-0"><div className="font-semibold text-[13px] text-[#001d21] dark:text-[#faf6ed] truncate">{l.name || 'Lead'}</div><div className="text-[11px] text-[#8a9ca0] dark:text-slate-500">{niceDate(l.dateAdded)}</div></div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[13px] text-[#333] dark:text-[#cdd8d7] whitespace-nowrap">{l.phone || '—'}</td>
                  <td className="px-4 py-3 text-[13px] text-[#333] dark:text-[#cdd8d7]">{l.source || '—'}</td>
                  <td className="px-4 py-3">
                    {activeTags.length > 0 && onUpdateLead ? (
                      <NiceSelect value={(l.interestTags || [])[0] || ''} onChange={(v) => setLeadTag(l, v)} className="h-7 px-2 text-[11.5px] font-semibold max-w-[150px]" options={[{ value: '', label: `No ${tagLabel.one.toLowerCase()}` }, ...activeTags.map((t) => ({ value: t.id, label: t.name, color: t.color }))]} />
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {(l.interestTags || []).map((tid) => { const def = tagById(tid); return def ? (
                          <span key={tid} className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#001d21] dark:text-[#faf6ed]"><span className="w-2 h-2 rounded-full" style={{ background: def.color }} />{def.name}</span>
                        ) : null; })}
                        {(l.interestTags || []).length === 0 && <span className="text-[#c7c2b6] dark:text-slate-600">—</span>}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {l.priority ? <span className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full ${PRIO[l.priority] || ''}`}>{l.priority}</span> : <span className="text-[#c7c2b6] dark:text-slate-600">—</span>}
                  </td>
                  <td className="px-4 py-3">
                    <NiceSelect value={stageIdOf(l)} onChange={(v) => onPick(l, v as ClientStageId)} disabled={busyId === l.id} className="h-7 px-2.5 text-[11.5px] font-bold rounded-full" options={(CLIENT_STAGE_IDS as readonly ClientStageId[]).map((sid) => ({ value: sid, label: clientStageLabel(businessType, sid) }))} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      {busyId === l.id && <Loader2 className="w-4 h-4 animate-spin text-[#8a9ca0]" />}
                      {l.phone && <a href={`tel:${l.phone}`} className="w-8 h-8 rounded-lg border border-black/10 dark:border-white/10 bg-white dark:bg-white/5 grid place-items-center" title="Call"><Phone className="w-4 h-4 text-[#001d21] dark:text-[#cdd8d7]" /></a>}
                      {l.phone && <a href={`https://wa.me/91${(l.phone || '').replace(/\D/g, '').slice(-10)}`} target="_blank" rel="noopener" className="w-8 h-8 rounded-lg border border-black/10 dark:border-white/10 bg-white dark:bg-white/5 grid place-items-center" title="WhatsApp"><MessageCircle className="w-4 h-4 text-emerald-600" /></a>}
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td colSpan={7} className="px-4 py-12 text-center text-sm text-[#8a9ca0] dark:text-slate-500">No leads{tagFilter || stageFilter || sourceFilter ? ' for this filter' : ' yet'}.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-black/5 dark:border-white/10 text-[12px] text-[#8a9ca0] dark:text-slate-500 font-medium">
          <span>Showing {filtered.length === 0 ? 0 : (pageSafe - 1) * PER + 1}–{Math.min(pageSafe * PER, filtered.length)} of {filtered.length}</span>
          {pageCount > 1 && (
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => setPage(Math.max(1, pageSafe - 1))} disabled={pageSafe <= 1} className="w-7 h-7 grid place-items-center rounded-lg bg-black/5 dark:bg-white/5 disabled:opacity-40">‹</button>
              {Array.from({ length: pageCount }).slice(0, 5).map((_, i) => <button key={i} type="button" onClick={() => setPage(i + 1)} className={`w-7 h-7 grid place-items-center rounded-lg font-bold ${pageSafe === i + 1 ? 'bg-[#fcb632] text-[#001d21]' : 'bg-black/5 dark:bg-white/5'}`}>{i + 1}</button>)}
              {pageCount > 5 && <span className="px-1">… {pageCount}</span>}
              <button type="button" onClick={() => setPage(Math.min(pageCount, pageSafe + 1))} disabled={pageSafe >= pageCount} className="w-7 h-7 grid place-items-center rounded-lg bg-black/5 dark:bg-white/5 disabled:opacity-40">›</button>
            </div>
          )}
        </div>
      </div>
      ) : (
        /* Pipeline (kanban) view */
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
          {(CLIENT_STAGE_IDS as readonly ClientStageId[]).map((id) => {
            const col = filtered.filter((l) => stageIdOf(l) === id);
            return (
              <div key={id} className="rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/5 dark:border-white/10 p-2">
                <div className="px-1 pb-2 flex items-center justify-between gap-1">
                  <span className="text-[10px] font-extrabold uppercase tracking-wide text-[#001d21] dark:text-[#faf6ed] truncate">{clientStageLabel(businessType, id)}</span>
                  <span className="text-[10px] font-bold text-[#5b7175] dark:text-slate-400 shrink-0">{col.length}</span>
                </div>
                <div className="space-y-2">
                  {col.map((l) => (
                    <div key={l.id} className="rounded-xl bg-white dark:bg-[#002a2f] border border-black/5 dark:border-white/10 p-2.5">
                      <div className="text-xs font-bold text-[#001d21] dark:text-[#faf6ed] truncate">{l.name}</div>
                      <div className="text-[10px] text-[#5b7175] dark:text-slate-400 truncate">{l.source || '—'}</div>
                      {l.priority && <span className={`inline-block mt-1.5 text-[9px] font-extrabold px-1.5 py-0.5 rounded-full ${PRIO[l.priority] || ''}`}>{l.priority}</span>}
                      {l.phone && <div className="flex items-center gap-1 mt-2">
                        <a href={`tel:${l.phone}`} className="grid place-items-center w-7 h-7 rounded-lg bg-black/5 dark:bg-white/10" title="Call"><Phone className="w-3.5 h-3.5" /></a>
                        <a href={`https://wa.me/91${(l.phone || '').replace(/\D/g, '').slice(-10)}`} target="_blank" rel="noopener" className="grid place-items-center w-7 h-7 rounded-lg bg-black/5 dark:bg-white/10" title="WhatsApp"><MessageCircle className="w-3.5 h-3.5 text-emerald-600" /></a>
                        <span className="ml-auto"><NiceSelect value={stageIdOf(l)} onChange={(v) => onPick(l, v as ClientStageId)} disabled={busyId === l.id} className="h-7 px-2 text-[10px] font-semibold max-w-[104px]" options={(CLIENT_STAGE_IDS as readonly ClientStageId[]).map((sid) => ({ value: sid, label: clientStageLabel(businessType, sid) }))} /></span>
                      </div>}
                    </div>
                  ))}
                  {col.length === 0 && <p className="text-[10px] text-[#5b7175] dark:text-slate-500 px-1 py-2">—</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Convert prompt */}
      {convertFor && (
        <Overlay onClose={() => setConvertFor(null)} title={`Mark ${convertFor.name} as ${custWord.replace(/s$/, '')}`}>
          <p className="text-xs text-[#5b7175] dark:text-slate-400 mb-3">Amount and date are required.</p>
          <input value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^0-9]/g, ''))} inputMode="numeric" placeholder="Amount ₹" className="field" />
          <input type="date" value={dt} onChange={(e) => setDt(e.target.value)} className="field" />
          <input value={item} onChange={(e) => setItem(e.target.value)} placeholder="What they took / bought (optional)" className="field" />
          <div className="flex gap-2 mt-2">
            <button disabled={!amt || !dt} onClick={() => { onChangeStage(convertFor, 'converted', { convert: { amount: Number(amt), date: dt, item } }); setConvertFor(null); }} className="btn-primary">Save</button>
            <button onClick={() => setConvertFor(null)} className="btn-ghost">Cancel</button>
          </div>
        </Overlay>
      )}
      {/* Lost prompt */}
      {lostFor && (
        <Overlay onClose={() => setLostFor(null)} title={`Mark ${lostFor.name} as Lost`}>
          <div className="mb-2"><NiceSelect value={reason} onChange={setReason} className="w-full h-10 px-3 text-sm" options={LOST_REASONS.map((r) => ({ value: r, label: r }))} /></div>
          <div className="flex gap-2 mt-2">
            <button onClick={() => { onChangeStage(lostFor, 'lost', { reason }); setLostFor(null); }} className="btn-primary">Save</button>
            <button onClick={() => setLostFor(null)} className="btn-ghost">Cancel</button>
          </div>
        </Overlay>
      )}
      <style>{`.field{display:block;width:100%;height:40px;padding:0 12px;margin-bottom:8px;border-radius:10px;border:1px solid rgba(0,0,0,.12);background:#fff;color:#001d21;font-size:14px}.dark .field{background:#001d21;color:#faf6ed;border-color:rgba(255,255,255,.15)}.btn-primary{background:#fcb632;color:#001d21;font-weight:800;font-size:13px;padding:0 16px;height:40px;border-radius:10px}.btn-primary:disabled{opacity:.5}.btn-ghost{border:1px solid rgba(0,0,0,.15);font-weight:700;font-size:13px;padding:0 16px;height:40px;border-radius:10px}.dark .btn-ghost{border-color:rgba(255,255,255,.2);color:#faf6ed}`}</style>
    </div>
  );
};

const Overlay: React.FC<{ title: string; onClose: () => void; children: React.ReactNode }> = ({ title, onClose, children }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
    <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#002a2f] text-[#001d21] dark:text-[#faf6ed] p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
      <h3 className="font-black text-base mb-3">{title}</h3>
      {children}
    </div>
  </div>
);

const CustomersScreen: React.FC<{ customers: ClientCustomer[]; custWord: string; loading: boolean }> = ({ customers, custWord, loading }) => {
  const sorted = [...customers].sort((a, b) => (b.total || 0) - (a.total || 0));
  const totalVal = sorted.reduce((t, c) => t + (c.total || 0), 0);
  const avg = sorted.length ? Math.round(totalVal / sorted.length) : 0;
  return (
    <div className="w-full">
      <div className="flex items-end justify-between gap-3 flex-wrap mb-4">
        <div>
          <h1 className="text-[20px] font-extrabold tracking-tight text-[#001d21] dark:text-white">{custWord}</h1>
          <p className="text-[12.5px] text-[#5b7175] dark:text-slate-400 font-medium mt-0.5">{sorted.length} total</p>
        </div>
        {loading && <Loader2 className="w-4 h-4 animate-spin text-[#5b7175]" />}
      </div>
      {sorted.length === 0 ? (
        <EmptyState title={`No ${custWord.toLowerCase()} yet`} sub={`When a lead is marked converted (with an amount), it shows here as a ${custWord.replace(/s$/, '').toLowerCase()}.`} />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3.5 mb-4">
            <BTile label={`Total ${custWord.toLowerCase()}`} value={sorted.length} Icon={Users} />
            <BTile label="Business value" value={inr(totalVal)} accent Icon={BarChart3} />
            <BTile label="Avg. ticket" value={inr(avg)} Icon={Check} />
          </div>
          <div className="rounded-2xl bg-white dark:bg-[#002a2f] border border-black/5 dark:border-white/10 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left">
                <thead>
                  <tr className="text-[10.5px] font-extrabold uppercase tracking-wide text-[#8a9ca0] dark:text-slate-500 border-b border-black/5 dark:border-white/10 bg-black/[0.015] dark:bg-white/[0.02]">
                    <th className="px-4 py-3">{custWord.replace(/s$/, '')}</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Visits</th>
                    <th className="px-4 py-3 text-right">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((c) => (
                    <tr key={c.id} className="border-b border-black/5 dark:border-white/5 last:border-0 hover:bg-black/[0.015] dark:hover:bg-white/[0.02]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="w-8 h-8 rounded-lg bg-[#fcb632]/15 text-[#a9730f] dark:text-[#fcb632] grid place-items-center font-bold text-xs shrink-0">{(c.name || '?').charAt(0).toUpperCase()}</span>
                          <div className="min-w-0 flex items-center gap-2"><span className="font-semibold text-[13px] text-[#001d21] dark:text-[#faf6ed] truncate">{c.name}</span>{c.repeat && <span className="text-[9.5px] font-extrabold px-1.5 py-0.5 rounded-full bg-[#fcb632] text-[#001d21]">Repeat</span>}</div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[13px] text-[#333] dark:text-[#cdd8d7] whitespace-nowrap">{c.phone || '—'}</td>
                      <td className="px-4 py-3 text-[13px] text-[#333] dark:text-[#cdd8d7]">{(c.purchases || []).length}</td>
                      <td className="px-4 py-3 text-right font-extrabold text-[#a9730f] dark:text-[#fcb632] whitespace-nowrap">{inr(c.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between px-4 py-3 border-t border-black/5 dark:border-white/10 text-[12px] text-[#8a9ca0] dark:text-slate-500 font-medium"><span>Showing {sorted.length} {custWord.toLowerCase()}</span></div>
          </div>
        </>
      )}
    </div>
  );
};

// ---------------- shared contact buttons ----------------
const ContactBtns: React.FC<{ phone?: string }> = ({ phone }) => {
  if (!phone) return <span className="text-[11px] text-[#5b7175] dark:text-slate-500">No phone</span>;
  const wa = (phone || '').replace(/\D/g, '').slice(-10);
  return (
    <div className="flex items-center gap-1.5 shrink-0">
      <a href={`tel:${phone}`} className="grid place-items-center w-8 h-8 rounded-lg bg-black/5 dark:bg-white/10" title="Call"><Phone className="w-4 h-4" /></a>
      <a href={`https://wa.me/91${wa}`} target="_blank" rel="noopener" className="grid place-items-center w-8 h-8 rounded-lg bg-[#25D366]/15" title="WhatsApp"><MessageCircle className="w-4 h-4 text-emerald-600" /></a>
    </div>
  );
};

const niceDate = (d: string) => { try { return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); } catch { return d; } };
const niceWhen = (iso: string) => { try { const dt = new Date(iso); return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) + ', ' + dt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); } catch { return iso; } };

// ---------------- Bookings screen (appointments / site visits / demos) ----------------
const BookingsScreen: React.FC<{ leads: Lead[]; businessType: string }> = ({ leads, businessType }) => {
  const key = bookingDateKey(businessType);
  const word = bookingWord(businessType);
  const tKey = todayKey();
  const booked = leads
    .map((l) => ({ l, date: (l.details?.[key] || '').slice(0, 10), raw: l.details?.[key] || '' }))
    .filter((x) => !!x.date)
    .sort((a, b) => a.date.localeCompare(b.date));

  const isConv = (l: Lead) => (l.clientStage || '').toLowerCase() === 'converted';
  const today = booked.filter((x) => x.date === tKey && !isConv(x.l));
  const upcoming = booked.filter((x) => x.date > tKey && !isConv(x.l));
  const missed = booked.filter((x) => x.date < tKey && !isConv(x.l));
  const done = booked.filter((x) => isConv(x.l));

  const rows: { l: Lead; date: string; status: 'Today' | 'Missed' | 'Upcoming' | 'Done' }[] = [
    ...today.map((x) => ({ ...x, status: 'Today' as const })),
    ...missed.map((x) => ({ ...x, status: 'Missed' as const })),
    ...upcoming.map((x) => ({ ...x, status: 'Upcoming' as const })),
    ...done.map((x) => ({ ...x, status: 'Done' as const })),
  ];
  const STAT: Record<string, string> = { Today: 'bg-[#f59e0b]/16 text-[#b5770a]', Missed: 'bg-[#DC2626]/12 text-[#DC2626]', Upcoming: 'bg-[#2563EB]/12 text-[#2563EB]', Done: 'bg-[#16A34A]/14 text-[#16A34A]' };
  return (
    <div className="w-full">
      <h1 className="text-[20px] font-extrabold tracking-tight text-[#001d21] dark:text-white mb-4 capitalize">{word.many}</h1>
      <div className="grid grid-cols-3 gap-3.5 mb-4">
        <BTile label="Today" value={today.length} Icon={Calendar} />
        <BTile label="Upcoming" value={upcoming.length} Icon={ListChecks} />
        <BTile label="Missed / not visited" value={missed.length} hot={missed.length > 0} Icon={AlertTriangle} />
      </div>
      {booked.length === 0 ? (
        <EmptyState title={`No ${word.many.toLowerCase()} yet`} sub={`When a lead gets ${word.one.toLowerCase()} date (set in the portal or by you), it shows here.`} />
      ) : (
        <div className="rounded-2xl bg-white dark:bg-[#002a2f] border border-black/5 dark:border-white/10 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left">
              <thead><tr className="text-[10.5px] font-extrabold uppercase tracking-wide text-[#8a9ca0] dark:text-slate-500 border-b border-black/5 dark:border-white/10 bg-black/[0.015] dark:bg-white/[0.02]">
                <th className="px-4 py-3">Date</th><th className="px-4 py-3">Name</th><th className="px-4 py-3">Source</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Contact</th>
              </tr></thead>
              <tbody>
                {rows.map((x) => (
                  <tr key={x.l.id} className="border-b border-black/5 dark:border-white/5 last:border-0 hover:bg-black/[0.015] dark:hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-bold text-[13px] text-[#a9730f] dark:text-[#fcb632] whitespace-nowrap">{niceDate(x.date)}</td>
                    <td className="px-4 py-3 font-semibold text-[13px] text-[#001d21] dark:text-[#faf6ed]">{x.l.name}</td>
                    <td className="px-4 py-3 text-[13px] text-[#333] dark:text-[#cdd8d7]">{x.l.source || '—'}</td>
                    <td className="px-4 py-3"><span className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full ${STAT[x.status]}`}>{x.status}</span></td>
                    <td className="px-4 py-3"><div className="flex justify-end"><ContactBtns phone={x.l.phone} /></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

// ---------------- Follow-ups & Tasks screen ----------------
const FollowupsScreen: React.FC<{ leads: Lead[] }> = ({ leads }) => {
  const tKey = todayKey();
  const items = leads
    .filter((l) => !!l.nextFollowUpDateTime)
    .map((l) => ({ l, when: l.nextFollowUpDateTime as string, day: (l.nextFollowUpDateTime as string).slice(0, 10) }))
    .sort((a, b) => a.when.localeCompare(b.when));

  const lastNote = (l: Lead) => {
    const h = l.followUpHistory || [];
    return (h.length ? h[h.length - 1].note : '') || l.notes || '';
  };
  const overdue = items.filter((x) => x.day < tKey);
  const today = items.filter((x) => x.day === tKey);
  const upcoming = items.filter((x) => x.day > tKey);

  const rows: { l: Lead; when: string; status: 'Overdue' | 'Today' | 'Upcoming' }[] = [
    ...overdue.map((x) => ({ ...x, status: 'Overdue' as const })),
    ...today.map((x) => ({ ...x, status: 'Today' as const })),
    ...upcoming.map((x) => ({ ...x, status: 'Upcoming' as const })),
  ];
  const STAT: Record<string, string> = { Overdue: 'bg-[#DC2626]/12 text-[#DC2626]', Today: 'bg-[#f59e0b]/16 text-[#b5770a]', Upcoming: 'bg-[#2563EB]/12 text-[#2563EB]' };
  return (
    <div className="w-full">
      <h1 className="text-[20px] font-extrabold tracking-tight text-[#001d21] dark:text-white mb-4">Follow-ups</h1>
      <div className="grid grid-cols-3 gap-3.5 mb-4">
        <BTile label="Overdue" value={overdue.length} hot={overdue.length > 0} Icon={AlertTriangle} />
        <BTile label="Today" value={today.length} Icon={ListChecks} />
        <BTile label="Upcoming" value={upcoming.length} Icon={Calendar} />
      </div>
      {items.length === 0 ? (
        <EmptyState title="No follow-ups scheduled" sub="When a lead has a next follow-up date (set in the portal or on the lead), it shows here as a to-do list." />
      ) : (
        <div className="rounded-2xl bg-white dark:bg-[#002a2f] border border-black/5 dark:border-white/10 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left">
              <thead><tr className="text-[10.5px] font-extrabold uppercase tracking-wide text-[#8a9ca0] dark:text-slate-500 border-b border-black/5 dark:border-white/10 bg-black/[0.015] dark:bg-white/[0.02]">
                <th className="px-4 py-3">Lead</th><th className="px-4 py-3">Note</th><th className="px-4 py-3">When</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Contact</th>
              </tr></thead>
              <tbody>
                {rows.map((x) => (
                  <tr key={x.l.id} className="border-b border-black/5 dark:border-white/5 last:border-0 hover:bg-black/[0.015] dark:hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-semibold text-[13px] text-[#001d21] dark:text-[#faf6ed]">{x.l.name}</td>
                    <td className="px-4 py-3 text-[12.5px] text-[#5b7175] dark:text-slate-400 max-w-[220px] truncate">{lastNote(x.l) || x.l.source || '—'}</td>
                    <td className="px-4 py-3 text-[12.5px] text-[#333] dark:text-[#cdd8d7] whitespace-nowrap">{niceWhen(x.when)}</td>
                    <td className="px-4 py-3"><span className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full ${STAT[x.status]}`}>{x.status}</span></td>
                    <td className="px-4 py-3"><div className="flex justify-end"><ContactBtns phone={x.l.phone} /></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

// ---------------- Team screen (portal roster, read-only) ----------------
const roleColor = (role: string) => {
  const r = (role || '').toLowerCase();
  if (r.includes('owner') || r.includes('admin')) return 'bg-[#fcb632] text-[#001d21]';
  if (r.includes('manager')) return 'bg-[#001d21] text-[#faf6ed] dark:bg-white/15 dark:text-[#faf6ed]';
  return 'bg-black/5 dark:bg-white/10 text-[#001d21] dark:text-[#faf6ed]';
};
const roleCanDo = (role: string) => {
  const r = (role || '').toLowerCase();
  if (r.includes('owner') || r.includes('admin')) return 'Everything';
  if (r.includes('manager')) return 'All leads · add/edit · change stage';
  if (r.includes('reception')) return 'Add leads · mark visits';
  if (r.includes('site')) return 'Assigned visits only';
  return 'Own leads only';
};
const TeamScreen: React.FC<{ members: { name: string; phone: string; role: string }[]; loading: boolean; clientName: string }> = ({ members, loading, clientName }) => (
  <div className="w-full">
    <div className="flex items-center justify-between mb-3">
      <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#5b7175] dark:text-slate-400">Team · {members.length}</p>
      {loading && <Loader2 className="w-4 h-4 animate-spin text-[#5b7175]" />}
    </div>
    {members.length === 0 ? (
      <EmptyState title="No team members yet" sub={`${clientName}'s staff who log in to the portal will show here. They are added inside the client's portal under Team.`} />
    ) : (
      <>
        <div className="rounded-2xl bg-white dark:bg-[#002a2f] border border-black/5 dark:border-white/10 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left">
              <thead>
                <tr className="text-[10.5px] font-extrabold uppercase tracking-wide text-[#8a9ca0] dark:text-slate-500 border-b border-black/5 dark:border-white/10 bg-black/[0.015] dark:bg-white/[0.02]">
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Can do</th>
                  <th className="px-4 py-3 text-right">Contact</th>
                </tr>
              </thead>
              <tbody>
                {members.map((mem, i) => {
                  const wa = (mem.phone || '').replace(/\D/g, '').slice(-10);
                  return (
                    <tr key={i} className="border-b border-black/5 dark:border-white/5 last:border-0 hover:bg-black/[0.015] dark:hover:bg-white/[0.02]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="grid place-items-center w-8 h-8 rounded-lg bg-[#001d21] text-[#faf6ed] font-bold text-xs shrink-0">{(mem.name || '?').slice(0, 1).toUpperCase()}</span>
                          <div className="min-w-0"><div className="font-semibold text-[13px] text-[#001d21] dark:text-[#faf6ed] truncate">{mem.name || 'Unnamed'}</div><div className="text-[11px] text-[#8a9ca0] dark:text-slate-500">{mem.phone || '—'}</div></div>
                        </div>
                      </td>
                      <td className="px-4 py-3"><span className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full ${roleColor(mem.role)}`}>{mem.role || 'Staff'}</span></td>
                      <td className="px-4 py-3 text-[12.5px] text-[#5b7175] dark:text-slate-400">{roleCanDo(mem.role)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          {mem.phone && <a href={`tel:${mem.phone}`} className="w-8 h-8 rounded-lg border border-black/10 dark:border-white/10 bg-white dark:bg-white/5 grid place-items-center" title="Call"><Phone className="w-4 h-4 text-[#001d21] dark:text-[#cdd8d7]" /></a>}
                          {mem.phone && <a href={`https://wa.me/91${wa}`} target="_blank" rel="noopener" className="w-8 h-8 rounded-lg border border-black/10 dark:border-white/10 bg-white dark:bg-white/5 grid place-items-center" title="WhatsApp"><MessageCircle className="w-4 h-4 text-emerald-600" /></a>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        <div className="mt-4 rounded-2xl bg-white dark:bg-[#002a2f] border border-black/5 dark:border-white/10 shadow-sm p-4 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <div className="font-bold text-[13.5px] text-[#001d21] dark:text-[#faf6ed]">Seats: {members.length} member{members.length === 1 ? '' : 's'}</div>
            <div className="text-[12px] text-[#5b7175] dark:text-slate-400 mt-0.5">Admin + 2 members free, then ₹499 / member / month.</div>
          </div>
          <span className="text-[11px] font-bold px-3 py-1.5 rounded-lg bg-[#fcb632]/15 text-[#a9730f] dark:text-[#fcb632]">Managed in portal</span>
        </div>
        <p className="text-[11px] text-[#5b7175] dark:text-slate-500 text-center pt-3">Team is managed inside the client&rsquo;s portal. This is a read-only view.</p>
      </>
    )}
  </div>
);

// ---------------- Lead Sources screen (where leads come from + how they convert) ----------------
const LeadSourcesScreen: React.FC<{ leads: Lead[]; custWord: string; clientId?: string }> = ({ leads, custWord, clientId }) => {
  // Super Admin controls: the raw lead-capture link + a Send test lead button.
  const [token, setToken] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [testState, setTestState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  useEffect(() => {
    let alive = true;
    if (clientId) getPortalWebhook(clientId).then((t) => { if (alive) setToken(t || ''); }).catch(() => { if (alive) setToken(''); });
    return () => { alive = false; };
  }, [clientId]);
  // Form mapping: per-client override rows (their field name -> our field).
  const [fmRows, setFmRows] = useState<{ from: string; to: string }[]>([]);
  const [fmState, setFmState] = useState<'idle' | 'saving' | 'saved'>('idle');
  useEffect(() => {
    let alive = true;
    if (clientId) getClientExtras(clientId).then((x) => { if (alive) setFmRows(Object.entries(x.fieldMap || {}).map(([from, to]) => ({ from, to }))); }).catch(() => { /* ignore */ });
    return () => { alive = false; };
  }, [clientId]);
  const FM_TARGETS = ['name', 'phone', 'email', 'address', 'message', 'company', 'city', 'source'];
  const saveFieldMap = async () => {
    if (!clientId) return;
    setFmState('saving');
    const map: Record<string, string> = {};
    fmRows.forEach((r) => { const k = r.from.trim(); if (k && r.to) map[k] = r.to; });
    try { await setPortalFieldMap(clientId, map); setFmState('saved'); setTimeout(() => setFmState('idle'), 1500); } catch { setFmState('idle'); }
  };
  const fieldMapCard = (
    <div className="rounded-2xl bg-white dark:bg-[#002a2f] border border-black/5 dark:border-white/10 shadow-sm p-5 mb-4">
      <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#5b7175] dark:text-slate-400">Field mapping (optional)</p>
      <p className="mt-1 text-xs text-[#5b7175] dark:text-slate-400">Most forms map automatically. Only if this client&rsquo;s form uses an odd field name we don&rsquo;t recognise, map it once here — <b>their field → our field</b>.</p>
      <div className="mt-3 space-y-2">
        {fmRows.map((r, i) => (
          <div key={i} className="flex items-center gap-2">
            <input value={r.from} onChange={(e) => setFmRows((xs) => xs.map((x, j) => (j === i ? { ...x, from: e.target.value } : x)))} placeholder="their field, e.g. mob_no" className="flex-1 min-w-0 rounded-lg border border-black/10 dark:border-white/10 bg-white dark:bg-[#001d21] px-2.5 py-2 text-sm" />
            <span className="text-[#5b7175]">→</span>
            <NiceSelect value={r.to} onChange={(v) => setFmRows((xs) => xs.map((x, j) => (j === i ? { ...x, to: v } : x)))} className="h-10 px-2.5 text-sm" options={[{ value: '', label: 'our field…' }, ...FM_TARGETS.map((t) => ({ value: t, label: t }))]} />
            <button type="button" onClick={() => setFmRows((xs) => xs.filter((_, j) => j !== i))} className="text-[#5b7175] hover:text-rose-500 px-1" aria-label="Remove">✕</button>
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <button type="button" onClick={() => setFmRows((xs) => [...xs, { from: '', to: '' }])} className="rounded-lg bg-black/5 dark:bg-white/10 text-[#001d21] dark:text-[#faf6ed] text-xs font-bold px-3 py-2">+ Add mapping</button>
        <button type="button" onClick={saveFieldMap} disabled={fmState === 'saving' || !clientId} className="rounded-lg bg-[#fcb632] text-[#001d21] text-xs font-black px-4 py-2 disabled:opacity-50">{fmState === 'saving' ? 'Saving…' : fmState === 'saved' ? 'Saved ✓' : 'Save mapping'}</button>
      </div>
    </div>
  );
  const hookUrl = token ? `https://www.techinfigo.com/api/hooks/in/${token}` : '';
  const copy = async () => { if (!hookUrl) return; try { await navigator.clipboard.writeText(hookUrl); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ } };
  const sendTest = async () => {
    if (!hookUrl) return;
    setTestState('sending');
    try {
      const body = new URLSearchParams({ name: 'Test Lead', phone: '9000000000', email: 'test@techinfigo.com', message: 'Test lead from CRM Lead Sources.', source: 'Test', test: '1' });
      const r = await fetch(hookUrl, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
      setTestState(r.ok ? 'sent' : 'error');
    } catch { setTestState('error'); }
  };

  const rows = useMemo(() => {
    const map = new Map<string, { total: number; converted: number }>();
    for (const l of leads) {
      const s = ((l.source || 'Other').trim()) || 'Other';
      const cur = map.get(s) || { total: 0, converted: 0 };
      cur.total += 1;
      if ((l.clientStage || '').toLowerCase() === 'converted') cur.converted += 1;
      map.set(s, cur);
    }
    return [...map.entries()].map(([source, v]) => ({ source, ...v, rate: v.total ? Math.round((v.converted / v.total) * 100) : 0 })).sort((a, b) => b.total - a.total);
  }, [leads]);
  const max = rows[0]?.total || 1;

  const webhookCard = (
    <div className="rounded-2xl bg-[#001d21] text-[#faf6ed] p-5 mb-4 shadow-sm">
      <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wide text-[#fcb632]"><Phone className="w-3.5 h-3.5" /> Lead-capture link (Super Admin)</p>
      <p className="mt-1 text-xs text-[#faf6ed]/55">Paste this into the client&rsquo;s website form, Zapier, Google Ads or any tool. Then send a test to confirm it works.</p>
      {hookUrl ? (
        <>
          <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-2">
            <code className="flex-1 min-w-0 rounded-xl bg-[#002a2f] ring-1 ring-white/10 px-3 py-2.5 text-xs overflow-x-auto whitespace-nowrap">{hookUrl}</code>
            <button type="button" onClick={copy} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#fcb632] text-[#001d21] font-black px-4 py-2.5 text-sm shrink-0">{copied ? <><Check className="w-4 h-4" strokeWidth={2.6} /> Copied</> : 'Copy link'}</button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <button type="button" onClick={sendTest} disabled={testState === 'sending'} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 text-white font-black px-4 py-2.5 text-sm disabled:opacity-60">{testState === 'sending' ? 'Sending…' : <><Check className="w-4 h-4" strokeWidth={2.6} /> Send test lead</>}</button>
            {testState === 'sent' && <span className="text-sm font-bold text-emerald-300">Test sent — it won&rsquo;t show or count in leads.</span>}
            {testState === 'error' && <span className="text-sm font-bold text-rose-300">Couldn&rsquo;t send — try again.</span>}
          </div>
        </>
      ) : (
        <p className="mt-3 rounded-xl bg-[#002a2f] px-3 py-2.5 text-sm text-[#faf6ed]/70">Loading the link…</p>
      )}
    </div>
  );

  if (leads.length === 0) return (
    <div className="w-full">
      {webhookCard}
      {clientId && fieldMapCard}
      <EmptyState title="No leads yet" sub="Connect a source above and send a test. When leads come in, this shows which sources bring the most and which convert best." />
    </div>
  );

  return (
    <div className="w-full">
      {webhookCard}
      {clientId && fieldMapCard}
      <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#5b7175] dark:text-slate-400 mb-3">Where leads come from · {rows.length} source{rows.length === 1 ? '' : 's'}</p>
      <div className="rounded-2xl bg-white dark:bg-[#002a2f] border border-black/5 dark:border-white/10 shadow-sm divide-y divide-black/5 dark:divide-white/5">
        {rows.map((r, i) => (
          <div key={r.source} className="p-3.5">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-sm font-bold text-[#001d21] dark:text-[#faf6ed] truncate flex items-center gap-2">
                {i === 0 && <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-[#fcb632] text-[#001d21]">TOP</span>}
                {r.source}
              </span>
              <span className="text-xs font-semibold text-[#5b7175] dark:text-slate-400 shrink-0">{r.total} lead{r.total === 1 ? '' : 's'} · {r.converted} {custWord.toLowerCase()} · {r.rate}%</span>
            </div>
            <div className="h-2 rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
              <div className="h-full rounded-full bg-[#fcb632]" style={{ width: `${Math.max(6, Math.round((r.total / max) * 100))}%` }} />
            </div>
          </div>
        ))}
      </div>
      <p className="text-[11px] text-[#5b7175] dark:text-slate-500 text-center pt-4">Bar length = how many leads. The % is how many of that source&rsquo;s leads became {custWord.toLowerCase()}.</p>
    </div>
  );
};

// ---------------- Conversion funnel ----------------
const Funnel: React.FC<{ m: Metrics; businessType: string; custWord: string }> = ({ m, businessType, custWord }) => {
  const f = m.funnel;
  const visitLabel = bookingWord(businessType).many;
  const bookedLabel = clientStageLabel(businessType, 'converted');
  const steps = [
    { label: 'All leads', n: f.total },
    { label: 'Contacted', n: f.contacted },
    { label: visitLabel, n: f.visit },
    { label: bookedLabel, n: f.booked },
  ];
  if (f.total === 0) return <p className="text-sm text-[#5b7175] dark:text-slate-400">No leads yet. The funnel shows how leads move from New → {bookedLabel}.</p>;
  return (
    <div className="space-y-2.5">
      {steps.map((s, i) => {
        const pct = f.total ? Math.round((s.n / f.total) * 100) : 0;
        const prev = i > 0 ? steps[i - 1].n : s.n;
        const drop = i > 0 && prev > 0 ? Math.round(((prev - s.n) / prev) * 100) : 0;
        return (
          <div key={s.label}>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-bold text-[#001d21] dark:text-[#faf6ed]">{s.label}</span>
              <span className="text-[#5b7175] dark:text-slate-400">{s.n} <span className="opacity-60">· {pct}%</span>{i > 0 && drop > 0 && <span className="text-[#ef4444] ml-1">↓{drop}%</span>}</span>
            </div>
            <div className="h-3 rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
              <div className={`h-full rounded-full ${i === steps.length - 1 ? 'bg-emerald-500' : 'bg-[#fcb632]'}`} style={{ width: `${Math.max(3, pct)}%` }} />
            </div>
          </div>
        );
      })}
      <div className="flex items-center justify-between pt-1 text-xs">
        <span className="text-[#5b7175] dark:text-slate-400">Overall conversion: <b className="text-[#001d21] dark:text-[#faf6ed]">{m.convRate}%</b></span>
        {f.lost > 0 && <span className="text-[#5b7175] dark:text-slate-400">Lost: <b className="text-[#b42121] dark:text-[#ffc9c9]">{f.lost}</b></span>}
      </div>
    </div>
  );
};

// ---------------- Quick-add lead modal ----------------
const QuickAddLead: React.FC<{ clientName: string; onCancel: () => void; onSave: (d: { name: string; phone: string; source: string }) => void }> = ({ clientName, onCancel, onSave }) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [source, setSource] = useState('Walk-in');
  const sources = ['Walk-in', 'Phone call', 'WhatsApp', 'Reference', 'Google', 'Facebook/Instagram', 'Other'];
  const field = 'w-full rounded-xl border-2 border-black/10 dark:border-white/15 bg-white dark:bg-[#001d21] px-3 py-2.5 text-sm text-[#001d21] dark:text-[#faf6ed]';
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/50 p-4" onClick={onCancel}>
      <div className="w-full max-w-sm rounded-2xl bg-[#faf6ed] dark:bg-[#002a2f] p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-base font-black text-[#001d21] dark:text-[#faf6ed]">Add a new lead</h3>
        <p className="text-xs text-[#5b7175] dark:text-slate-400 mb-3">For {clientName}. It syncs to their portal.</p>
        <div className="grid gap-3">
          <label className="grid gap-1"><span className="text-xs font-bold text-[#5b7175] dark:text-slate-400">Name <span className="text-[#ef4444]">*</span></span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Customer name" className={field} autoFocus /></label>
          <label className="grid gap-1"><span className="text-xs font-bold text-[#5b7175] dark:text-slate-400">Phone</span>
            <input value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^0-9+ ]/g, ''))} inputMode="tel" placeholder="Mobile number" className={field} /></label>
          <label className="grid gap-1"><span className="text-xs font-bold text-[#5b7175] dark:text-slate-400">Source</span>
            <NiceSelect value={source} onChange={setSource} className="w-full h-10 px-3 text-sm" options={sources.map((s) => ({ value: s, label: s }))} /></label>
        </div>
        <div className="mt-4 flex items-center justify-end gap-2">
          <button onClick={onCancel} className="text-sm font-semibold text-[#5b7175] dark:text-slate-400 px-3 py-2">Cancel</button>
          <button disabled={!name.trim()} onClick={() => onSave({ name: name.trim(), phone: phone.trim(), source })} className="text-sm font-bold rounded-xl bg-[#001d21] text-[#faf6ed] dark:bg-[#fcb632] dark:text-[#001d21] px-4 py-2 disabled:opacity-40">Add lead</button>
        </div>
      </div>
    </div>
  );
};

// ---------------- business label helper ----------------
function bizLabel(businessType?: string): string {
  const map: Record<string, string> = { realestate: 'Real Estate', coaching: 'Coaching / Classes', clinic: 'Clinic / Hospital', salon: 'Salon / Spa', restaurant: 'Restaurant / Food', retail: 'Shop / Showroom', service: 'Service Business', general: 'General Business' };
  const t = (businessType || 'general').toLowerCase();
  return map[t] || (t.charAt(0).toUpperCase() + t.slice(1));
}

// ---------------- Reports screen (monthly summary, shareable) ----------------
const ReportsScreen: React.FC<{ metrics: Metrics; businessType: string; custWord: string; clientName: string; clientLeads?: Lead[]; tagDefs?: InterestTag[] }> = ({ metrics: m, businessType, custWord, clientName, clientLeads = [], tagDefs = [] }) => {
  const [copied, setCopied] = useState(false);
  const monthLabel = new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const bWord = bookingWord(businessType).many;
  const tagLabel = interestTagLabel(businessType);

  // L1-c: per-tag breakdown (leads, contacted, visit/booked, converted, conversion %).
  const tagRows = useMemo(() => {
    const rank = (l: Lead) => { const s = (l.clientStage || '').toLowerCase(); return s === 'converted' ? 3 : s === 'interested' ? 2 : s === 'contacted' ? 1 : s === 'lost' ? -1 : 0; };
    const rowFor = (leads: Lead[]) => {
      const total = leads.length;
      const contacted = leads.filter((l) => rank(l) >= 1).length;
      const visit = leads.filter((l) => rank(l) >= 2).length;
      const converted = leads.filter((l) => (l.clientStage || '').toLowerCase() === 'converted').length;
      return { total, contacted, visit, converted, conv: total ? Math.round((converted / total) * 100) : 0 };
    };
    const rows = tagDefs.filter((t) => t.active || clientLeads.some((l) => (l.interestTags || []).includes(t.id)))
      .map((t) => ({ tag: t, ...rowFor(clientLeads.filter((l) => (l.interestTags || []).includes(t.id))) }))
      .filter((r) => r.total > 0)
      .sort((a, b) => b.total - a.total);
    const untagged = rowFor(clientLeads.filter((l) => (l.interestTags || []).length === 0));
    return { rows, untagged };
  }, [clientLeads, tagDefs]);

  const shareText = useMemo(() => {
    const lines = [
      `📊 ${clientName} — ${monthLabel} Report`,
      `(prepared by Techinfigo)`,
      ``,
      `• New leads this month: ${m.monthLeadsCount}`,
      `• Total leads: ${m.total}`,
      `• ${bWord} (upcoming): ${m.apptUpcoming}`,
      `• ${custWord}: ${m.converted} converted`,
      `• Business done this month: ₹${m.salesMonth.toLocaleString('en-IN')}`,
      `• Conversion rate: ${m.convRate}%`,
      `• Earned per lead: ₹${m.revPerLead.toLocaleString('en-IN')}`,
    ];
    if (m.sources.length) {
      lines.push(``, `Top lead sources:`);
      m.sources.slice(0, 3).forEach((s, i) => lines.push(`${i + 1}. ${s.source} — ${s.count}`));
    }
    lines.push(``, `— Techinfigo · 95573 38487`);
    return lines.join('\n');
  }, [m, clientName, monthLabel, bWord, custWord]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(shareText); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ }
  };

  const card = 'rounded-2xl bg-white dark:bg-[#002a2f] border border-black/5 dark:border-white/10 shadow-sm px-4 py-4';
  return (
    <div className="w-full space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#5b7175] dark:text-slate-400">Monthly report</p>
          <h2 className="text-lg font-black text-[#001d21] dark:text-[#faf6ed]">{monthLabel}</h2>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <div className={card}><div className="text-2xl font-black text-[#001d21] dark:text-[#faf6ed]">{m.monthLeadsCount}</div><div className="text-[11px] font-bold mt-0.5">New leads this month</div></div>
        <div className={card}><div className="text-2xl font-black text-[#001d21] dark:text-[#faf6ed]">{m.total}</div><div className="text-[11px] font-bold mt-0.5">Total leads</div></div>
        <div className={card}><div className="text-2xl font-black text-[#001d21] dark:text-[#faf6ed]">{m.apptUpcoming}</div><div className="text-[11px] font-bold mt-0.5">{bWord} upcoming</div></div>
        <div className={card}><div className="text-2xl font-black text-emerald-600">{m.converted}</div><div className="text-[11px] font-bold mt-0.5">{custWord} converted</div></div>
        <div className={card}><div className="text-2xl font-black text-[#001d21] dark:text-[#faf6ed]">₹{m.salesMonth.toLocaleString('en-IN')}</div><div className="text-[11px] font-bold mt-0.5">Business this month</div></div>
        <div className={card}><div className="text-2xl font-black text-[#fcb632]">{m.convRate}%</div><div className="text-[11px] font-bold mt-0.5">Conversion rate</div></div>
        <div className={card}><div className="text-2xl font-black text-[#001d21] dark:text-[#faf6ed]">₹{m.revPerLead.toLocaleString('en-IN')}</div><div className="text-[11px] font-bold mt-0.5">Earned per lead</div></div>
        <div className={card}><div className="text-2xl font-black text-emerald-600">₹{m.salesTotal.toLocaleString('en-IN')}</div><div className="text-[11px] font-bold mt-0.5">Total business (all-time)</div></div>
      </div>

      {/* L1-c: per-property / per-treatment breakdown */}
      {tagRows.rows.length > 0 && (
        <div className={card}>
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#5b7175] dark:text-slate-400 mb-3">By {tagLabel.one.toLowerCase()}</p>
          <div className="overflow-x-auto -mx-1 px-1">
            <table className="w-full text-sm min-w-[460px]">
              <thead>
                <tr className="text-left text-[10px] uppercase text-[#5b7175] dark:text-slate-400">
                  <th className="py-1.5 pr-2">{tagLabel.one}</th>
                  <th className="py-1.5 px-2 text-center">Leads</th>
                  <th className="py-1.5 px-2 text-center">Contacted</th>
                  <th className="py-1.5 px-2 text-center">{bWord}</th>
                  <th className="py-1.5 px-2 text-center">{custWord}</th>
                  <th className="py-1.5 px-2 text-center">Conv.</th>
                </tr>
              </thead>
              <tbody>
                {tagRows.rows.map((r) => (
                  <tr key={r.tag.id} className="border-t border-black/5 dark:border-white/5">
                    <td className="py-2 pr-2"><span className="inline-flex items-center gap-1.5 font-semibold text-[#001d21] dark:text-[#faf6ed]"><span className="w-2.5 h-2.5 rounded-full" style={{ background: r.tag.color }} />{r.tag.name}</span></td>
                    <td className="py-2 px-2 text-center font-bold">{r.total}</td>
                    <td className="py-2 px-2 text-center">{r.contacted}</td>
                    <td className="py-2 px-2 text-center">{r.visit}</td>
                    <td className="py-2 px-2 text-center text-emerald-600 font-bold">{r.converted}</td>
                    <td className="py-2 px-2 text-center font-bold text-[#fcb632]">{r.conv}%</td>
                  </tr>
                ))}
                {tagRows.untagged.total > 0 && (
                  <tr className="border-t border-black/5 dark:border-white/5 text-[#5b7175] dark:text-slate-400">
                    <td className="py-2 pr-2 font-semibold">Untagged</td>
                    <td className="py-2 px-2 text-center font-bold">{tagRows.untagged.total}</td>
                    <td className="py-2 px-2 text-center">{tagRows.untagged.contacted}</td>
                    <td className="py-2 px-2 text-center">{tagRows.untagged.visit}</td>
                    <td className="py-2 px-2 text-center">{tagRows.untagged.converted}</td>
                    <td className="py-2 px-2 text-center">{tagRows.untagged.conv}%</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-white dark:bg-[#002a2f] border border-black/5 dark:border-white/10 shadow-sm p-4">
        <div className="flex items-center justify-between mb-2">
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#5b7175] dark:text-slate-400">Ready to send to the client</p>
          <button onClick={() => void copy()} className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg bg-[#001d21] text-[#faf6ed] dark:bg-[#fcb632] dark:text-[#001d21]">
            <MessageCircle className="w-3.5 h-3.5" /> {copied ? 'Copied ✓' : 'Copy for WhatsApp'}
          </button>
        </div>
        <pre className="whitespace-pre-wrap text-xs text-[#001d21] dark:text-[#faf6ed] font-sans leading-relaxed">{shareText}</pre>
      </div>
      <p className="text-[11px] text-[#5b7175] dark:text-slate-500 text-center">These numbers are live from this client&rsquo;s leads. Copy and send it on WhatsApp, or paste into a report.</p>
    </div>
  );
};

// ---------------- Settings screen (read-only client overview + sync) ----------------
const SettingsScreen: React.FC<{ client: Client; businessType: string; stageV2: boolean; membersCount: number; customersCount: number; custWord: string; onSync: () => void; clientLeads?: Lead[]; onUpdateClient?: (client: Client) => void; trashedCount?: number; onReloadExtras?: () => void }> = ({ client, businessType, stageV2, membersCount, customersCount, custWord, onSync, clientLeads = [], onUpdateClient, trashedCount = 0, onReloadExtras }) => {
  const [syncing, setSyncing] = useState(false);
  const [synced, setSynced] = useState(false);
  const [emptying, setEmptying] = useState(false);
  const [trashMsg, setTrashMsg] = useState<string | null>(null);
  const doSync = () => { setSyncing(true); onSync(); setTimeout(() => { setSyncing(false); setSynced(true); setTimeout(() => setSynced(false), 2500); }, 900); };
  const doEmptyTrash = async () => {
    if (!window.confirm(`Permanently delete ${trashedCount} lead${trashedCount === 1 ? '' : 's'} from ${client.name}'s portal Trash? This cannot be undone. (Your agency CRM keeps its own copy.)`)) return;
    setEmptying(true); setTrashMsg(null);
    try { const r = await emptyPortalTrash(client.id); setTrashMsg(`Emptied — ${r.emptied} removed.`); onReloadExtras?.(); }
    catch { setTrashMsg('Could not empty Trash.'); }
    setEmptying(false);
  };

  const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
    <div className="flex items-center justify-between gap-3 py-3 border-b border-black/5 dark:border-white/5 last:border-0">
      <span className="text-xs font-bold text-[#5b7175] dark:text-slate-400">{label}</span>
      <span className="text-sm font-semibold text-[#001d21] dark:text-[#faf6ed] text-right">{children}</span>
    </div>
  );

  return (
    <div className="w-full space-y-5">
      <div className="rounded-2xl bg-white dark:bg-[#002a2f] border border-black/5 dark:border-white/10 shadow-sm p-5">
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-lg font-black text-[#001d21] dark:text-[#faf6ed]">{client.name}</h2>
          <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full ${client.portal?.enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-black/5 dark:bg-white/10 text-[#5b7175]'}`}>{client.portal?.enabled ? 'Portal ON' : 'Portal OFF'}</span>
        </div>
        <div className="mt-2">
          <Row label="Business type">{bizLabel(businessType)}</Row>
          <Row label="5-stage board">{stageV2 ? <span className="text-emerald-600">On</span> : <span className="text-[#5b7175]">Off (old stages)</span>}</Row>
          <Row label="Portal login (phone)">{client.portal?.phone || '—'}</Row>
          <Row label="Team members">{membersCount}</Row>
          <Row label={`${custWord} so far`}>{customersCount}</Row>
          <Row label="Portal link">techinfigo.com/portal</Row>
        </div>
      </div>

      {/* Full portal control lives here in the Client CRM: on/off, features, team members and seat limit. */}
      {onUpdateClient && <ClientPortalTab client={client} plans={[]} onUpdateClient={onUpdateClient} onSyncNow={onSync} />}

      {/* Empty Trash — super-admin (agency) only. */}
      <div className="rounded-2xl bg-white dark:bg-[#002a2f] border border-black/5 dark:border-white/10 shadow-sm p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-[#001d21] dark:text-[#faf6ed] flex items-center gap-1.5"><Trash2 className="w-4 h-4" /> Portal Trash</p>
            <p className="text-[11px] text-[#5b7175] dark:text-slate-400">{trashedCount > 0 ? `${trashedCount} deleted lead${trashedCount === 1 ? '' : 's'} in this client's Trash.` : 'Trash is empty.'} Clients can delete and restore; only you can empty it for good. Your agency CRM keeps its own copy.</p>
            {trashMsg && <p className="text-[11px] font-bold text-emerald-600 mt-1">{trashMsg}</p>}
          </div>
          <button onClick={doEmptyTrash} disabled={emptying || trashedCount === 0} className="shrink-0 inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-lg bg-rose-600 text-white disabled:opacity-40">
            {emptying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />} Empty Trash
          </button>
        </div>
      </div>

      {onUpdateClient && <InterestTagManager client={client} businessType={businessType} clientLeads={clientLeads} onUpdateClient={onUpdateClient} />}

      <div className="flex items-center justify-between rounded-2xl bg-white dark:bg-[#002a2f] border border-black/5 dark:border-white/10 shadow-sm p-4">
        <div>
          <p className="text-sm font-bold text-[#001d21] dark:text-[#faf6ed]">Push latest data to the portal</p>
          <p className="text-[11px] text-[#5b7175] dark:text-slate-400">Updates what the client sees in their portal right now.</p>
        </div>
        <button onClick={doSync} disabled={syncing} className="inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-lg bg-[#001d21] text-[#faf6ed] dark:bg-[#fcb632] dark:text-[#001d21] disabled:opacity-60">
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} /> {synced ? 'Synced ✓' : syncing ? 'Syncing…' : 'Sync now'}
        </button>
      </div>

    </div>
  );
};

// Part L (L1): manage this client's property / treatment / course / product tags.
const InterestTagManager: React.FC<{ client: Client; businessType: string; clientLeads: Lead[]; onUpdateClient: (client: Client) => void }> = ({ client, businessType, clientLeads, onUpdateClient }) => {
  const label = interestTagLabel(businessType);
  const tags = client.interestTagDefs || [];
  const [name, setName] = useState('');
  const [color, setColor] = useState(TAG_COLORS[0]);

  const usedCount = (tagId: string) => clientLeads.filter((l) => (l.interestTags || []).includes(tagId)).length;
  const save = (next: InterestTag[]) => onUpdateClient({ ...client, interestTagDefs: next });

  const add = () => {
    const nm = name.trim();
    if (!nm) return;
    if (tags.some((t) => t.name.trim().toLowerCase() === nm.toLowerCase())) { setName(''); return; }
    save([...tags, { id: `tag-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, name: nm, color, active: true }]);
    setName(''); setColor(TAG_COLORS[(tags.length + 1) % TAG_COLORS.length]);
  };
  const rename = (id: string, nm: string) => save(tags.map((t) => (t.id === id ? { ...t, name: nm } : t)));
  const recolor = (id: string, c: string) => save(tags.map((t) => (t.id === id ? { ...t, color: c } : t)));
  const toggle = (id: string) => save(tags.map((t) => (t.id === id ? { ...t, active: !t.active } : t)));
  const setKeywords = (id: string, csv: string) => save(tags.map((t) => (t.id === id ? { ...t, matchKeywords: csv.split(',').map((s) => s.trim()).filter(Boolean) } : t)));
  const remove = (id: string) => {
    if (usedCount(id) > 0) { window.alert('This tag is used on some leads. Archive it instead of deleting.'); return; }
    if (window.confirm('Delete this tag?')) save(tags.filter((t) => t.id !== id));
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-[#002a2f] border border-black/5 dark:border-white/10 shadow-sm p-5">
      <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#5b7175] dark:text-slate-400 mb-1">{label.many}</p>
      <p className="text-[12px] text-[#5b7175] dark:text-slate-400 mb-3">Tag every lead with the {label.one.toLowerCase()} it is for. Archived tags stay on old leads but aren&rsquo;t offered for new ones.</p>

      {tags.length > 0 && (
        <div className="space-y-2 mb-4">
          {tags.map((t) => (
            <div key={t.id} className={`rounded-xl border px-3 py-2 ${t.active ? 'border-black/5 dark:border-white/10' : 'border-black/5 dark:border-white/10 opacity-60'}`}>
              <div className="flex flex-wrap items-center gap-2">
                <input type="color" value={t.color} onChange={(e) => recolor(t.id, e.target.value)} className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent p-0" aria-label="Tag colour" />
                <input value={t.name} onChange={(e) => rename(t.id, e.target.value)} className="flex-1 min-w-[120px] bg-transparent text-sm font-semibold text-[#001d21] dark:text-[#faf6ed] border border-transparent hover:border-black/10 focus:border-[#fcb632] rounded px-2 py-1 outline-none" />
                {usedCount(t.id) > 0 && <span className="text-[10px] text-[#5b7175] dark:text-slate-400">{usedCount(t.id)} lead{usedCount(t.id) > 1 ? 's' : ''}</span>}
                <button type="button" onClick={() => toggle(t.id)} className={`text-[10px] font-bold px-2 py-1 rounded-full ${t.active ? 'bg-emerald-100 text-emerald-700' : 'bg-black/5 dark:bg-white/10 text-[#5b7175]'}`}>{t.active ? 'Active' : 'Archived'}</button>
                <button type="button" onClick={() => remove(t.id)} className="text-[#5b7175] hover:text-rose-600" aria-label="Delete tag"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
              <input value={(t.matchKeywords || []).join(', ')} onChange={(e) => setKeywords(t.id, e.target.value)} placeholder="Auto-tag words (e.g. Baikunthpuram, GHI) — comma separated" className="mt-1.5 w-full bg-[#faf6ed] dark:bg-white/5 border border-black/5 dark:border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] outline-none focus:border-[#fcb632]" />
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent p-0" aria-label="New tag colour" />
        <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') add(); }} placeholder={`Add a ${label.one.toLowerCase()}…`} className="flex-1 min-w-[140px] bg-[#faf6ed] dark:bg-white/5 border border-black/5 dark:border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-[#fcb632]" />
        <button type="button" onClick={add} disabled={!name.trim()} className="text-xs font-bold px-3.5 py-2 rounded-lg bg-[#001d21] text-[#faf6ed] dark:bg-[#fcb632] dark:text-[#001d21] disabled:opacity-50">Add</button>
      </div>
    </div>
  );
};

// Part M (M-a): Access Control — a read-only view of what a client has and what
// each team member can do. Permissions are derived from each member's role
// (members get their permissions from their role), mirroring the portal presets.
type PermRow = { view: boolean; add: boolean; edit: boolean; del: boolean; download: boolean; leadScope: 'assigned' | 'team' | 'all'; changeStage: boolean; markLost: boolean; markVisit: boolean; seeFullPhone: boolean; settings: boolean; assign: boolean; import: boolean };
const CRM_ROLE_PRESETS: Record<string, PermRow> = {
  manager:   { view: true, add: true, edit: true, del: false, download: false, leadScope: 'all', changeStage: true, markLost: true, markVisit: true, seeFullPhone: true, settings: false, assign: true, import: false },
  sales:     { view: true, add: true, edit: true, del: false, download: false, leadScope: 'assigned', changeStage: true, markLost: true, markVisit: false, seeFullPhone: true, settings: false, assign: false, import: false },
  reception: { view: true, add: true, edit: false, del: false, download: false, leadScope: 'all', changeStage: true, markLost: false, markVisit: true, seeFullPhone: true, settings: false, assign: true, import: false },
  siteteam:  { view: true, add: true, edit: false, del: false, download: false, leadScope: 'assigned', changeStage: false, markLost: false, markVisit: true, seeFullPhone: true, settings: false, assign: false, import: false },
};
const PERM_COLS: [keyof PermRow, string][] = [
  ['view', 'View'], ['add', 'Add'], ['edit', 'Edit'], ['assign', 'Assign'], ['del', 'Delete'], ['download', 'Download'], ['import', 'Import'],
  ['changeStage', 'Change stage'], ['markLost', 'Mark Lost'], ['markVisit', 'Mark visit'], ['seeFullPhone', 'Full phone'], ['settings', 'Settings'],
];
const MODULE_CATALOG: [string, string][] = [
  ['leads', 'Leads'], ['customers', 'Customers'], ['bookings', 'Bookings'], ['followups', 'Follow-ups'],
  ['team', 'Team'], ['sources', 'Lead Sources'], ['reports', 'Reports'], ['calendar', 'Calendar'],
];

// Part M (M2): powers the Super Admin can hand to the Client Admin. Webhooks stay Techinfigo-only (not listed).
const DELEGATABLE_POWERS: { key: string; label: string; desc: string; risky?: boolean }[] = [
  { key: 'editRolePerms', label: 'Edit role permissions', desc: 'Change what each staff role can do (within your limits).' },
  { key: 'manageTags', label: 'Manage property / interest tags', desc: 'Add, rename or archive their own tags.' },
  { key: 'leadAssignment', label: 'Lead assignment rules', desc: 'Decide how new leads are shared among staff.' },
  { key: 'bookingSettings', label: 'Booking / calendar settings', desc: 'Change visit / appointment settings.' },
  { key: 'whatsappAlerts', label: 'WhatsApp alert settings', desc: 'Turn their own alerts on/off.' },
  { key: 'leadSourcesView', label: 'Lead Sources view', desc: 'See their connected lead sources (read-only).' },
  { key: 'staffDownload', label: 'Allow staff to download / export', desc: 'Let staff export lead lists.', risky: true },
  { key: 'staffDelete', label: 'Allow staff to delete', desc: 'Let staff delete leads.', risky: true },
  { key: 'seeFullPhone', label: 'See full phone numbers', desc: 'Show full numbers to staff.', risky: true },
];

const AccessScreen: React.FC<{ client: Client; businessType: string; members: { name: string; phone: string; role: string }[]; loading: boolean; onUpdateClient?: (client: Client) => void }> = ({ client, businessType, members, loading, onUpdateClient }) => {
  const powers = client.delegatedPowers || {};
  const setPower = (key: string, label: string, on: boolean, risky?: boolean) => {
    if (!onUpdateClient) return;
    if (risky && on && !window.confirm(`Let the client manage "${label}" themselves? This is a sensitive power.`)) return;
    const entry = { id: `act-pow-${Date.now()}`, action: `Power "${label}" → ${on ? 'Client Admin can manage' : 'Only Techinfigo'}`, timestamp: new Date().toISOString(), icon: 'note' as const };
    onUpdateClient({ ...client, delegatedPowers: { ...powers, [key]: on }, recentActivity: [entry, ...(client.recentActivity || [])].slice(0, 200) });
  };
  const features = (client.portal?.features || []).map((f) => f.toLowerCase());
  const limits = client.portal?.limits || {};
  const moduleOn = (key: string) => key === 'leads' || features.some((f) => f.includes(key));
  const onCount = MODULE_CATALOG.filter(([k]) => moduleOn(k)).length;
  const tick = (v: boolean) => v ? <Check className="w-4 h-4 text-emerald-600 inline" /> : <X className="w-4 h-4 text-[#cbd5e1] dark:text-slate-600 inline" />;
  const card = 'rounded-2xl bg-white dark:bg-[#002a2f] border border-black/5 dark:border-white/10 shadow-sm';

  // #4 Lead powers (leadPowersV1): effective perms = role preset + admin overrides.
  // Flag OFF or no override saved => identical to the plain preset (no change).
  const powersEditable = leadPowersEnabled();
  const rolePerms = client.rolePerms || {};
  const effPerms = (role: string): PermRow => {
    const base = CRM_ROLE_PRESETS[(role || '').toLowerCase()] || CRM_ROLE_PRESETS.sales;
    if (!powersEditable) return base;
    return { ...base, ...(rolePerms[(role || '').toLowerCase()] || {}) } as PermRow;
  };
  const toggleRolePower = (role: string, key: keyof PermRow) => {
    if (!onUpdateClient) return;
    const r = (role || '').toLowerCase();
    const cur = effPerms(r)[key] as boolean;
    const next: Record<string, Record<string, boolean>> = { ...rolePerms, [r]: { ...(rolePerms[r] || {}), [key as string]: !cur } };
    const entry = { id: `act-rp-${Date.now()}`, action: `Role "${r}" power "${key as string}" → ${!cur ? 'ON' : 'OFF'}`, timestamp: new Date().toISOString(), icon: 'note' as const };
    onUpdateClient({ ...client, rolePerms: next, recentActivity: [entry, ...(client.recentActivity || [])].slice(0, 200) });
    if (client.id) setPortalRolePerms(client.id, next).catch(() => { /* portal push best-effort; CRM copy already saved */ });
  };
  const resetRolePowers = (role: string) => {
    if (!onUpdateClient) return;
    const r = (role || '').toLowerCase();
    const next = { ...rolePerms };
    delete next[r];
    onUpdateClient({ ...client, rolePerms: next });
    if (client.id) setPortalRolePerms(client.id, next).catch(() => { /* best-effort */ });
  };
  const rolesInUse = Array.from(new Set(members.map((m) => (m.role || 'sales').toLowerCase()).filter((r) => CRM_ROLE_PRESETS[r])));
  const editableCols = PERM_COLS.filter(([k]) => k !== 'view'); // 'view' stays always-on

  // #4 Stage 2 (leadPowersV1): per-role allowed pipeline stages. Empty = all (no change).
  const roleStages = client.roleStages || {};
  const stageIdsAllowed = (role: string): string[] => roleStages[(role || '').toLowerCase()] || [];
  const toggleRoleStage = (role: string, stageId: ClientStageId) => {
    if (!onUpdateClient) return;
    const r = (role || '').toLowerCase();
    const cur = stageIdsAllowed(r);
    // A role with no list = all stages. First tap builds a list from all stages minus the
    // tapped one (i.e. "hide this stage"); after that it's a plain toggle.
    const base = cur.length ? cur : (CLIENT_STAGE_IDS as readonly string[]).slice();
    const next = base.includes(stageId) ? base.filter((s) => s !== stageId) : [...base, stageId];
    const map = { ...roleStages, [r]: next };
    if (next.length === 0 || next.length === CLIENT_STAGE_IDS.length) delete map[r]; // full set or empty = all (store nothing)
    const entry = { id: `act-rs-${Date.now()}`, action: `Role "${r}" stage access changed`, timestamp: new Date().toISOString(), icon: 'note' as const };
    onUpdateClient({ ...client, roleStages: map, recentActivity: [entry, ...(client.recentActivity || [])].slice(0, 200) });
    if (client.id) setPortalRoleStages(client.id, map).catch(() => { /* best-effort portal push */ });
  };
  const resetRoleStages = (role: string) => {
    if (!onUpdateClient) return;
    const r = (role || '').toLowerCase();
    const map = { ...roleStages };
    delete map[r];
    onUpdateClient({ ...client, roleStages: map });
    if (client.id) setPortalRoleStages(client.id, map).catch(() => { /* best-effort */ });
  };

  return (
    <div className="w-full space-y-5">
      <div className="flex items-center gap-2">
        <ShieldCheck className="w-5 h-5 text-[#fcb632]" />
        <div>
          <h2 className="text-lg font-black text-[#001d21] dark:text-[#faf6ed]">Access Control</h2>
          <p className="text-[12px] text-[#5b7175] dark:text-slate-400">What {client.name} has, and what each team member can do. (Read-only — change it in the main CRM.)</p>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className={`${card} p-4`}><div className="text-[12px] font-semibold text-[#5b7175] dark:text-slate-400">Business type</div><div className="text-base font-extrabold text-[#001d21] dark:text-[#faf6ed] mt-1 capitalize">{bizLabel(businessType)}</div></div>
        <div className={`${card} p-4`}><div className="text-[12px] font-semibold text-[#5b7175] dark:text-slate-400">Team members</div><div className="text-[28px] leading-none font-extrabold text-[#001d21] dark:text-[#faf6ed] mt-2">{members.length}{limits.maxTeam ? <span className="text-sm text-[#5b7175]"> / {limits.maxTeam}</span> : ''}</div></div>
        <div className={`${card} p-4`}><div className="text-[12px] font-semibold text-[#5b7175] dark:text-slate-400">Modules on</div><div className="text-[28px] leading-none font-extrabold text-[#001d21] dark:text-[#faf6ed] mt-2">{onCount}</div></div>
        <div className={`${card} p-4`}><div className="text-[12px] font-semibold text-[#5b7175] dark:text-slate-400">Portal</div><div className="text-base font-extrabold mt-1">{client.portal?.enabled ? <span className="text-emerald-600">ON</span> : <span className="text-[#5b7175]">OFF</span>}</div></div>
      </div>

      {/* Modules */}
      <div className={`${card} p-5`}>
        <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#5b7175] dark:text-slate-400 mb-3">Modules</p>
        <div className="flex flex-wrap gap-2">
          {MODULE_CATALOG.map(([k, label]) => (
            <span key={k} className={`text-xs font-semibold px-2.5 py-1 rounded-full inline-flex items-center gap-1.5 ${moduleOn(k) ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' : 'bg-black/5 dark:bg-white/10 text-[#5b7175]'}`}>
              {moduleOn(k) ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />} {label} · {moduleOn(k) ? 'On' : 'Not given'}
            </span>
          ))}
        </div>
      </div>

      {/* Limits */}
      <div className={`${card} p-5`}>
        <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#5b7175] dark:text-slate-400 mb-3">Limits</p>
        <div className="grid grid-cols-3 gap-3 text-sm">
          <div><span className="text-[#5b7175] dark:text-slate-400 text-xs block">Team members</span><span className="font-bold">{limits.maxTeam ?? '—'}</span></div>
          <div><span className="text-[#5b7175] dark:text-slate-400 text-xs block">Site team</span><span className="font-bold">{limits.maxSiteTeam ?? '—'}</span></div>
          <div><span className="text-[#5b7175] dark:text-slate-400 text-xs block">Call numbers</span><span className="font-bold">{limits.callNumbers ?? '—'}</span></div>
        </div>
      </div>

      {/* Delegated powers (M2) */}
      <div className={`${card} p-5`}>
        <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#5b7175] dark:text-slate-400 mb-1">Delegated powers</p>
        <p className="text-[11px] text-[#5b7175] dark:text-slate-400 mb-3">Choose what the client can manage themselves. Everything else stays with Techinfigo. Webhooks are always Techinfigo-only.</p>
        <div className="space-y-2">
          {DELEGATABLE_POWERS.map((pw) => {
            const on = !!powers[pw.key];
            return (
              <div key={pw.key} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black/5 dark:border-white/10 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#001d21] dark:text-[#faf6ed]">{pw.label} {pw.risky && <span className="text-[9px] font-bold text-rose-600 align-middle">RISKY</span>}</p>
                  <p className="text-[11px] text-[#5b7175] dark:text-slate-400">{pw.desc}</p>
                </div>
                <div className="flex rounded-lg border border-black/10 dark:border-white/15 overflow-hidden text-[11px] font-bold shrink-0">
                  <button type="button" disabled={!onUpdateClient} onClick={() => setPower(pw.key, pw.label, false)} className={`px-2.5 py-1.5 ${!on ? 'bg-[#001d21] text-[#faf6ed] dark:bg-[#fcb632] dark:text-[#001d21]' : 'text-[#5b7175]'}`}>Only Techinfigo</button>
                  <button type="button" disabled={!onUpdateClient} onClick={() => setPower(pw.key, pw.label, true, pw.risky)} className={`px-2.5 py-1.5 ${on ? 'bg-emerald-600 text-white' : 'text-[#5b7175]'}`}>Client can manage</button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* #4 Lead powers: editable per-role powers (leadPowersV1 ON). Flag OFF hides this. */}
      {powersEditable && rolesInUse.length > 0 && (
        <div className={`${card} p-5`}>
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#5b7175] dark:text-slate-400 mb-1">Edit role powers</p>
          <p className="text-[11px] text-[#5b7175] dark:text-slate-400 mb-3">Tap a cell to turn a power on or off for a whole role. Changes apply to every member with that role at their next login. &ldquo;Reset&rdquo; puts a role back to its default.</p>
          <div className="overflow-x-auto -mx-1 px-1">
            <table className="w-full text-sm min-w-[720px]">
              <thead>
                <tr className="text-[10px] uppercase text-[#5b7175] dark:text-slate-400">
                  <th className="text-left py-2 pr-2">Role</th>
                  {editableCols.map(([, label]) => <th key={label} className="py-2 px-1 text-center">{label}</th>)}
                  <th className="py-2 px-1 text-center">Reset</th>
                </tr>
              </thead>
              <tbody>
                {rolesInUse.map((role) => {
                  const p = effPerms(role);
                  const dirty = !!rolePerms[role] && Object.keys(rolePerms[role]).length > 0;
                  return (
                    <tr key={role} className="border-t border-black/5 dark:border-white/5">
                      <td className="py-2 pr-2 font-semibold capitalize text-[#001d21] dark:text-[#faf6ed]">{role}{dirty && <span className="ml-1 text-[9px] font-bold text-[#fcb632] align-top">•edited</span>}</td>
                      {editableCols.map(([key]) => (
                        <td key={key} className="py-2 px-1 text-center">
                          <button type="button" onClick={() => toggleRolePower(role, key)} aria-pressed={p[key] as boolean} className="inline-grid place-items-center w-7 h-7 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition" title={`${p[key] ? 'On' : 'Off'} — tap to toggle`}>
                            {p[key] ? <Check className="w-4 h-4 text-emerald-600" /> : <X className="w-4 h-4 text-[#cbd5e1] dark:text-slate-600" />}
                          </button>
                        </td>
                      ))}
                      <td className="py-2 px-1 text-center">
                        <button type="button" onClick={() => resetRolePowers(role)} disabled={!dirty} className="text-[10px] font-bold text-[#5b7175] hover:text-[#001d21] dark:hover:text-[#faf6ed] disabled:opacity-30">Reset</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* #4 Stage 2: per-role stage access (leadPowersV1 ON). Flag OFF hides this. */}
      {powersEditable && rolesInUse.length > 0 && (
        <div className={`${card} p-5`}>
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#5b7175] dark:text-slate-400 mb-1">Stage access per role</p>
          <p className="text-[11px] text-[#5b7175] dark:text-slate-400 mb-3">Choose which pipeline stages each role can see. All stages are on by default — tap a stage to hide it from that role. Takes effect at the member&rsquo;s next login.</p>
          <div className="space-y-3">
            {rolesInUse.map((role) => {
              const allowed = stageIdsAllowed(role);
              const limited = allowed.length > 0;
              const isOn = (id: string) => !limited || allowed.includes(id);
              return (
                <div key={role} className="flex flex-wrap items-center gap-2">
                  <span className="w-20 shrink-0 text-xs font-bold capitalize text-[#001d21] dark:text-[#faf6ed]">{role}</span>
                  {CLIENT_STAGE_IDS.map((id) => (
                    <button key={id} type="button" onClick={() => toggleRoleStage(role, id)} aria-pressed={isOn(id)} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${isOn(id) ? 'bg-[#fcb632] text-[#001d21]' : 'bg-black/5 dark:bg-white/10 text-[#5b7175] line-through'}`}>
                      {clientStageLabel(businessType, id)}
                    </button>
                  ))}
                  {limited && <button type="button" onClick={() => resetRoleStages(role)} className="text-[10px] font-bold text-[#5b7175] hover:text-[#001d21] dark:hover:text-[#faf6ed]">Reset (all)</button>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Team & permission matrix */}
      <div className={`${card} p-5`}>
        <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#5b7175] dark:text-slate-400 mb-1">Team &amp; permissions</p>
        <p className="text-[11px] text-[#5b7175] dark:text-slate-400 mb-3 flex items-center gap-1"><Lock className="w-3 h-3" /> {powersEditable ? 'Each member\u2019s powers, from their role (with your edits above).' : 'Controlled by Techinfigo — set in the main CRM. Shown from each member\u2019s role.'}</p>
        {loading ? <p className="text-sm text-[#5b7175] flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> loading…</p> : members.length === 0 ? (
          <p className="text-sm text-[#5b7175] dark:text-slate-400">No team members yet.</p>
        ) : (
          <div className="overflow-x-auto -mx-1 px-1">
            <table className="w-full text-sm min-w-[720px]">
              <thead>
                <tr className="text-[10px] uppercase text-[#5b7175] dark:text-slate-400">
                  <th className="text-left py-2 pr-2">Member</th>
                  {(leadPowersEnabled() ? PERM_COLS : PERM_COLS.filter(([k]) => k !== 'assign' && k !== 'import')).map(([, label]) => <th key={label} className="py-2 px-1 text-center">{label}</th>)}
                  <th className="py-2 px-1 text-center">Leads</th>
                </tr>
              </thead>
              <tbody>
                {members.map((mem, i) => {
                  const p = effPerms(mem.role);
                  return (
                    <tr key={i} className="border-t border-black/5 dark:border-white/5">
                      <td className="py-2 pr-2">
                        <div className="font-semibold text-[#001d21] dark:text-[#faf6ed]">{mem.name || mem.phone}</div>
                        <div className="text-[10px] text-[#5b7175] dark:text-slate-400 capitalize">{mem.role || 'staff'}</div>
                      </td>
                      {(leadPowersEnabled() ? PERM_COLS : PERM_COLS.filter(([k]) => k !== 'assign' && k !== 'import')).map(([key]) => <td key={key} className="py-2 px-1 text-center">{tick(p[key] as boolean)}</td>)}
                      <td className="py-2 px-1 text-center text-[11px] font-semibold">{p.leadScope === 'all' ? 'All' : 'Own'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

const AllClientsLanding: React.FC<{ clients: Client[]; clientLeads: Lead[]; onSelectClient: (id: string) => void; custWordFor: (t?: string) => string }> = ({ clients, clientLeads, onSelectClient }) => (
  <div className="w-full">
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
