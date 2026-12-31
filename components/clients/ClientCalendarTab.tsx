import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, CalendarDays, Trash2, MessageCircle, ListPlus, Eye, Copy, Check } from 'lucide-react';
import { BulkPlanModal } from './BulkPlanModal';
import type { Client, ClientPlanItem, PlanKind, PlanStatus } from '../../types';
import { planKinds } from '../../types';
import { Modal } from '../common/Modal';
import { dayKey, formatTagStyle, isContent, isLate, nextStatus, statusFlow, statusLabel, statusStyle, time12 } from './planUtils';

/**
 * One client's planning calendar: posts, reels, stories, ads, shoots and
 * meetings, each moving Idea → Making → Approved → Posted (or Planned → Done).
 * Month grid on bigger screens, a day-by-day list on phones. Items also show
 * on the main Calendar.
 */

const PLATFORMS = ['Instagram', 'Facebook', 'YouTube', 'Google', 'LinkedIn', 'WhatsApp', 'Website'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// "Where" platform picker: real brand logos (premium). Monochrome so the
// selected state can use the theme's yellow; the shape stays the real logo.
const Svg: React.FC<{ className?: string; d: string | string[] }> = ({ className, d }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
    {(Array.isArray(d) ? d : [d]).map((p, i) => <path key={i} d={p} />)}
  </svg>
);
const PLATFORM_ICON: Record<string, React.FC<{ className?: string }>> = {
  Instagram: (p) => <Svg {...p} d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163C8.741 0 8.332.014 7.052.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />,
  Facebook: (p) => <Svg {...p} d="M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z" />,
  YouTube: (p) => <Svg {...p} d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />,
  Google: (p) => <Svg {...p} d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z" />,
  LinkedIn: (p) => <Svg {...p} d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />,
  WhatsApp: (p) => <Svg {...p} d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413" />,
  Website: (p) => <Svg {...p} d={["M12 2a10 10 0 100 20 10 10 0 000-20zm0 2c.9 0 2.3 1.5 3 4H9c.7-2.5 2.1-4 3-4zM5.1 8H8c-.1.9-.2 1.9-.2 3s.1 2.1.2 3H5.1A8 8 0 014 12c0-1.4.4-2.8 1.1-4zm0 8H8c.7 2.5 2.1 4 4 4-.9 0-2.3-1.5-3-4H5.1zm13.8 0H16c-.7 2.5-2.1 4-3 4 .9 0 2.3-1.5 3-4h2.9A8 8 0 0120 12c0 1.4-.4 2.8-1.1 4zM16 14c.1-.9.2-1.9.2-3s-.1-2.1-.2-3h2.9c.7 1.2 1.1 2.6 1.1 4s-.4 2.8-1.1 4H16zm-2 0H10c-.1-.9-.2-1.9-.2-3s.1-2.1.2-3h4c.1.9.2 1.9.2 3s-.1 2.1-.2 3zm2-10c1.3.5 2.5 1.4 3.3 2.5-.6.3-1.3.5-2 .7-.3-1.3-.8-2.4-1.3-3.2zM8 4.5C7.5 5.3 7 6.4 6.7 7.7c-.7-.2-1.4-.4-2-.7C5.5 5.9 6.7 5 8 4.5zM4.7 16.3c.6-.3 1.3-.5 2-.7.3 1.3.8 2.4 1.3 3.2-1.3-.5-2.5-1.4-3.3-2.5zm11.3 2.5c.5-.8 1-1.9 1.3-3.2.7.2 1.4.4 2 .7-.8 1.1-2 2-3.3 2.5z"]} />,
};

type Draft = {
  id?: string;
  date: string;
  time: string;
  kind: PlanKind;
  title: string;
  platforms: string[];
  status: PlanStatus;
  notes: string;
  previewUrl: string;
  postUrl: string;
  hook: string;
  script: string;
  caption: string;
  cta: string;
  clientComment?: string;
  changeRequested?: boolean;
};

const blank = (date: string): Draft => ({ date, time: '', kind: 'Post', title: '', platforms: ['Instagram'], status: 'Idea', notes: '', previewUrl: '', postUrl: '', hook: '', script: '', caption: '', cta: '' });

const niceDay = (key: string) =>
  new Date(`${key}T00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

/** A reel script in "0–7 s: voice [On screen: text]" form → table rows.
 *  Returns [] when the script isn't in that timecode form (then show it plainly). */
type ScriptRow = { time: string; voice: string; screen: string };
const parseScriptRows = (s: string): ScriptRow[] => {
  const lines = (s || '').split(/\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return [];
  const rows: ScriptRow[] = [];
  for (const line of lines) {
    const m = line.match(/^(\d+\s*[–—-]\s*\d+\s*s)\s*[:.]\s*(.*)$/i);
    if (!m) return []; // not a timecode script — use the plain view
    let rest = m[2];
    let screen = '';
    const on = rest.match(/\[on[\s-]*screen[:\-]?\s*([^\]]*)\]/i);
    if (on) { screen = on[1].trim(); rest = rest.replace(on[0], '').trim(); }
    rows.push({ time: m[1].replace(/\s+/g, ''), voice: rest, screen });
  }
  return rows;
};

export const ClientCalendarTab: React.FC<{
  client: Client;
  items: ClientPlanItem[];
  onSave: (item: ClientPlanItem) => void;
  onDelete: (id: string) => void;
}> = ({ client, items, onSave, onDelete }) => {
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [view, setView] = useState<'calendar' | 'board' | 'list'>('calendar');
  const [listFilter, setListFilter] = useState<PlanStatus | 'all'>('all');
  const [dragId, setDragId] = useState<string | null>(null);
  const BOARD_COLS: PlanStatus[] = ['Idea', 'Making', 'Approved', 'Done'];
  const moveTo = (id: string, status: PlanStatus) => {
    const it = items.find((x) => x.id === id);
    if (it && it.status !== status && statusFlow(it.kind).includes(status)) onSave({ ...it, status, updatedAt: new Date().toISOString() });
  };
  const [error, setError] = useState<string | null>(null);
  const [scriptPopup, setScriptPopup] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyScript = async (text: string) => {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
      else throw new Error('no clipboard');
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.focus(); ta.select();
        document.execCommand('copy'); document.body.removeChild(ta);
      } catch { /* ignore */ }
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  const todayKey = dayKey(new Date());

  const monthPrefix = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
  const monthItems = useMemo(
    () =>
      items
        .filter((i) => i.date.startsWith(monthPrefix))
        .sort((a, b) => (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99'))),
    [items, monthPrefix],
  );
  const byDay = useMemo(() => {
    const m = new Map<string, ClientPlanItem[]>();
    monthItems.forEach((i) => m.set(i.date, [...(m.get(i.date) || []), i]));
    return m;
  }, [monthItems]);

  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const out: (string | null)[] = Array(first.getDay()).fill(null);
    for (let d = 1; d <= days; d++) out.push(dayKey(new Date(month.getFullYear(), month.getMonth(), d)));
    while (out.length % 7) out.push(null);
    return out;
  }, [month]);

  const done = monthItems.filter((i) => i.status === 'Done').length;
  const late = monthItems.filter((i) => isLate(i, todayKey)).length;
  const monthName = month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  const phone = (client.phone || '').replace(/\D/g, '');
  const wa = phone.length === 10 ? `91${phone}` : phone;
  const planText = [
    `Hi ${client.name}, here is your plan for ${monthName}:`,
    ...monthItems.map(
      (i) =>
        `• ${niceDay(i.date)}${i.time ? ` ${time12(i.time)}` : ''}: ${i.kind} – ${i.title}${i.platforms?.length && isContent(i.kind) ? ` (${i.platforms.join(', ')})` : ''}`,
    ),
    '',
    'Let us know if you want any change. – Team Techinfigo',
  ].join('\n');

  const shift = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));

  const openNew = (date?: string) => {
    setError(null);
    setScriptPopup(false);
    setDraft(blank(date || (todayKey.startsWith(monthPrefix) ? todayKey : `${monthPrefix}-01`)));
  };
  const openEdit = (i: ClientPlanItem) => {
    setError(null);
    setScriptPopup(false);
    setDraft({ id: i.id, date: i.date, time: i.time || '', kind: i.kind, title: i.title, platforms: i.platforms || [], status: i.status, notes: i.notes || '', previewUrl: i.previewUrl || '', postUrl: i.postUrl || '', hook: i.hook || '', script: i.script || '', caption: i.caption || '', cta: i.cta || '', clientComment: i.clientComment, changeRequested: i.changeRequested });
  };

  const save = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!draft) return;
    if (!draft.title.trim()) return setError('Write what it is, e.g. "Diwali offer reel".');
    if (!draft.date) return setError('Pick a date.');
    const now = new Date().toISOString();
    const existing = draft.id ? items.find((i) => i.id === draft.id) : undefined;
    const flow = statusFlow(draft.kind);
    const normUrl = (u: string) => (/^https?:\/\//i.test(u) ? u : `https://${u}`);
    const postLink = isContent(draft.kind) && draft.postUrl.trim() ? normUrl(draft.postUrl.trim()) : '';
    // A live post link means it's posted → status Done ("Posted").
    const effStatus: PlanStatus = postLink ? 'Done' : flow.includes(draft.status) ? draft.status : 'Idea';
    onSave({
      id: draft.id || `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      clientId: client.id,
      date: draft.date,
      time: draft.time || undefined,
      kind: draft.kind,
      title: draft.title.trim(),
      platforms: isContent(draft.kind) ? draft.platforms : [],
      status: effStatus,
      notes: draft.notes.trim() || undefined,
      ...(draft.hook.trim() ? { hook: draft.hook.trim() } : {}),
      ...(draft.script.trim() ? { script: draft.script.trim() } : {}),
      ...(draft.caption.trim() ? { caption: draft.caption.trim() } : {}),
      ...(draft.cta.trim() ? { cta: draft.cta.trim() } : {}),
      ...(isContent(draft.kind) && draft.previewUrl.trim() ? { previewUrl: normUrl(draft.previewUrl.trim()) } : {}),
      ...(postLink ? { postUrl: postLink } : {}),
      // A new design link means the asked-for change has been made.
      ...(draft.changeRequested && (draft.previewUrl.trim() || '') === (existing?.previewUrl || '') ? { changeRequested: true } : {}),
      ...(draft.clientComment ? { clientComment: draft.clientComment } : {}),
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    });
    setDraft(null);
  };

  const advance = (i: ClientPlanItem) => {
    const n = nextStatus(i);
    if (n) onSave({ ...i, status: n, updatedAt: new Date().toISOString() });
  };

  const input =
    'w-full h-10 px-3 rounded-lg border border-border-base dark:border-slate-600 bg-white dark:bg-slate-800 text-sm text-text-base dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-secondary-accent/50';
  const chip = (on: boolean) =>
    `px-3 py-1.5 rounded-full text-xs font-semibold border ${
      on ? 'bg-slate-900 text-white border-slate-900 dark:bg-amber-400 dark:text-slate-900 dark:border-amber-400' : 'border-border-base dark:border-slate-600 text-text-muted'
    }`;

  return (
    <div className="space-y-4">
      {/* Month bar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex items-center gap-1 sm:mr-auto">
          <button type="button" onClick={() => shift(-1)} aria-label="Previous month" className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 sm:flex-none sm:min-w-[10rem] text-center">
            <p className="text-lg font-bold text-text-heading dark:text-white leading-tight">{monthName}</p>
            <p className="text-xs text-text-muted whitespace-nowrap">
              {monthItems.length} planned · {done} done{late ? <span className="text-rose-600 font-semibold"> · {late} late</span> : null}
            </p>
          </div>
          <button type="button" onClick={() => shift(1)} aria-label="Next month" className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <ChevronRight className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}
            className="ml-1 px-2.5 py-1 rounded-lg border border-border-base dark:border-slate-600 text-xs font-semibold text-text-muted"
          >
            Today
          </button>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => openNew()}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-secondary-accent text-secondary-accent-text text-sm font-semibold hover:opacity-90 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" /> Add plan
          </button>
          <button
            type="button"
            onClick={() => setBulkOpen(true)}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-border-base dark:border-slate-600 text-sm font-semibold text-text-base dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <ListPlus className="w-4 h-4" /> Bulk add
          </button>
          {items.length > 0 && (
            <button
              type="button"
              onClick={() => setRemoveOpen(true)}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-rose-300 dark:border-rose-500/40 text-sm font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" /> Bulk remove
            </button>
          )}
          {wa && monthItems.length > 0 && (
            <a
              href={`https://wa.me/${wa}?text=${encodeURIComponent(planText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-border-base dark:border-slate-600 text-sm font-semibold text-text-base dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" /> <span className="sm:hidden">Send plan</span><span className="hidden sm:inline">Send plan on WhatsApp</span>
            </a>
          )}
        </div>
      </div>

      {/* View switcher: Calendar · Board · List */}
      <div className="inline-flex self-start rounded-lg bg-slate-100 dark:bg-slate-800 p-1 gap-1">
        {([['calendar', 'Calendar'], ['board', 'Board'], ['list', 'List']] as const).map(([v, label]) => (
          <button key={v} type="button" onClick={() => setView(v)} className={`px-3.5 py-1.5 rounded-md text-sm font-semibold transition ${view === v ? 'bg-secondary-accent text-secondary-accent-text shadow-sm' : 'text-text-muted hover:text-text-heading'}`}>
            {label}
          </button>
        ))}
      </div>

      {view === 'calendar' && (<>
      {/* Month grid (tablet / laptop) */}
      <div className="hidden sm:grid grid-cols-7 gap-px bg-slate-200 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-700/60 rounded-xl overflow-hidden">
        {WEEKDAYS.map((d) => (
          <div key={d} className="py-2 text-center text-xs font-semibold text-text-muted bg-slate-100 dark:bg-slate-800/60">
            {d}
          </div>
        ))}
        {cells.map((key, idx) => {
          const list = key ? byDay.get(key) || [] : [];
          const isToday = key === todayKey;
          return (
            <div
              key={idx}
              onClick={() => key && openNew(key)}
              className={`min-h-[108px] p-1.5 flex flex-col gap-1 ${key ? 'bg-white dark:bg-slate-900 cursor-pointer hover:bg-amber-50/60 dark:hover:bg-slate-800/70' : 'bg-slate-50 dark:bg-slate-800/30'}`}
            >
              {key && (
                <span
                  className={`self-start text-xs font-bold w-6 h-6 grid place-items-center rounded-full ${
                    isToday ? 'bg-secondary-accent text-secondary-accent-text' : 'text-text-muted'
                  }`}
                >
                  {Number(key.slice(8))}
                </span>
              )}
              {list.slice(0, 3).map((i) => (
                <button
                  key={i.id}
                  type="button"
                  title={`${i.kind}: ${i.title} (${statusLabel(i.status, i.kind)})`}
                  onClick={(e) => {
                    e.stopPropagation();
                    openEdit(i);
                  }}
                  className={`w-full text-left px-1.5 py-0.5 rounded text-[11px] font-semibold truncate ${statusStyle(i.status)} ${
                    isLate(i, todayKey) ? 'ring-1 ring-rose-500' : ''
                  }`}
                >
                  <span className={`mr-1 px-1 py-px rounded text-[8.5px] font-extrabold uppercase tracking-wide ${formatTagStyle(i.kind)}`}>{i.kind}</span>{i.changeRequested ? <span className="inline-block w-1.5 h-1.5 rounded-full bg-rose-400 mr-1 align-middle" title="Change requested" /> : null}{i.title}
                </button>
              ))}
              {list.length > 3 && <span className="text-[11px] text-text-muted text-center">+{list.length - 3} more</span>}
            </div>
          );
        })}
      </div>

      {/* Day-by-day list (phones) */}
      <div className="sm:hidden space-y-3">
        {monthItems.length === 0 && (
          <div className="rounded-xl border border-dashed border-border-base dark:border-slate-700 p-6 text-center text-sm text-text-muted">
            <CalendarDays className="w-8 h-8 mx-auto mb-2 opacity-50" />
            Nothing planned for {monthName}. Tap <b>Add plan</b> to add a post, reel, shoot or meeting.
          </div>
        )}
        {Array.from(byDay.entries()).map(([key, list]) => (
          <div key={key}>
            <p className={`text-xs font-bold uppercase tracking-wider mb-1.5 ${key === todayKey ? 'text-secondary-accent' : 'text-text-muted'}`}>
              {niceDay(key)}
              {key === todayKey ? ' · Today' : ''}
            </p>
            <ul className="space-y-2">
              {list.map((i) => (
                <li
                  key={i.id}
                  className={`flex items-center gap-3 rounded-xl border bg-white dark:bg-slate-800/60 p-3 ${
                    isLate(i, todayKey) ? 'border-rose-300 dark:border-rose-700' : 'border-border-base dark:border-slate-700'
                  }`}
                >
                  <button type="button" onClick={() => openEdit(i)} className="min-w-0 flex-1 text-left">
                    <p className="font-semibold text-sm text-text-heading dark:text-white truncate flex items-center gap-1.5">
                      <span className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wide ${formatTagStyle(i.kind)}`}>{i.kind}</span>
                      <span className="truncate">{i.title}</span>
                    </p>
                    <p className="text-xs text-text-muted truncate">
                      {[i.time ? time12(i.time) : null, i.platforms?.length && isContent(i.kind) ? i.platforms.join(', ') : null, isLate(i, todayKey) ? 'late' : null].filter(Boolean).join(' · ') || i.kind}
                    </p>
                    {i.changeRequested && <p className="text-xs font-semibold text-amber-700 dark:text-amber-300 truncate">✏️ Client: “{i.clientComment}”</p>}
                  </button>
                  {i.postUrl && (
                    <a href={i.postUrl} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} title="View the live post" className="shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline">
                      <Eye className="w-3.5 h-3.5" /> Post
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => advance(i)}
                    disabled={!nextStatus(i)}
                    title={nextStatus(i) ? `Tap to mark ${statusLabel(nextStatus(i)!, i.kind)}` : undefined}
                    className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-bold ${statusStyle(i.status)}`}
                  >
                    {statusLabel(i.status, i.kind)}
                    {nextStatus(i) ? ' ›' : ''}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <p className="hidden sm:block text-xs text-text-muted">Click a day to add a plan. Click a plan to change it or move it along.</p>
      </>)}

      {/* Board view — stage-wise (like Leads) */}
      {view === 'board' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {BOARD_COLS.map((st) => {
            const col = monthItems.filter((i) => i.status === st);
            return (
              <div
                key={st}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => { if (dragId) moveTo(dragId, st); setDragId(null); }}
                className="rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-border-base dark:border-slate-700 p-2 min-h-[140px]"
              >
                <div className="flex items-center justify-between px-1 py-1 mb-1.5">
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${statusStyle(st)}`}>{statusLabel(st, 'Reel')}</span>
                  <span className="text-xs font-semibold text-text-muted">{col.length}</span>
                </div>
                <div className="space-y-2">
                  {col.map((i) => (
                    <div
                      key={i.id}
                      draggable
                      onDragStart={() => setDragId(i.id)}
                      onClick={() => openEdit(i)}
                      className="rounded-lg bg-white dark:bg-slate-900 border border-border-base dark:border-slate-700 p-2.5 cursor-pointer hover:border-slate-400 dark:hover:border-slate-500"
                    >
                      <span className={`px-1.5 py-px rounded text-[9px] font-extrabold uppercase tracking-wide ${formatTagStyle(i.kind)}`}>{i.kind}</span>
                      {i.changeRequested && <span className="ml-1 inline-block w-1.5 h-1.5 rounded-full bg-rose-400 align-middle" title="Change requested" />}
                      <p className="text-[13px] font-semibold text-text-heading dark:text-white mt-1.5">{i.title}</p>
                      <p className="text-[11px] text-text-muted mt-1">{niceDay(i.date)}{i.platforms?.length && isContent(i.kind) ? ` · ${i.platforms.join(' · ')}` : ''}</p>
                    </div>
                  ))}
                  {col.length === 0 && <p className="text-[11px] text-text-muted text-center py-4">—</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* List view — status filter + table */}
      {view === 'list' && (() => {
        const shown = monthItems.filter((i) => listFilter === 'all' || i.status === listFilter);
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {(['all', ...BOARD_COLS] as const).map((f) => {
                const n = f === 'all' ? monthItems.length : monthItems.filter((i) => i.status === f).length;
                return (
                  <button key={f} type="button" onClick={() => setListFilter(f)} className={`text-xs font-semibold rounded-full px-3 py-1 ${listFilter === f ? 'bg-secondary-accent text-secondary-accent-text' : 'border border-border-base dark:border-slate-600 text-text-muted hover:text-text-heading'}`}>
                    {f === 'all' ? 'All' : statusLabel(f as PlanStatus, 'Reel')} {n}
                  </button>
                );
              })}
            </div>
            <div className="overflow-x-auto rounded-xl border border-border-base dark:border-slate-700">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[10px] font-bold uppercase tracking-wide text-text-muted bg-slate-50 dark:bg-slate-800/60">
                    <th className="px-3 py-2">Type</th><th className="px-3 py-2">Title</th><th className="px-3 py-2">Date</th><th className="px-3 py-2">Where</th><th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((i) => (
                    <tr key={i.id} onClick={() => openEdit(i)} className="border-t border-border-base dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="px-3 py-2"><span className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wide ${formatTagStyle(i.kind)}`}>{i.kind}</span></td>
                      <td className="px-3 py-2 font-semibold text-text-heading dark:text-white">{i.title}{i.changeRequested ? <span className="ml-1 inline-block w-1.5 h-1.5 rounded-full bg-rose-400 align-middle" title="Change requested" /> : null}</td>
                      <td className="px-3 py-2 text-text-muted whitespace-nowrap">{niceDay(i.date)}</td>
                      <td className="px-3 py-2 text-text-muted text-xs">{i.platforms?.length && isContent(i.kind) ? i.platforms.join(', ') : '—'}</td>
                      <td className="px-3 py-2"><button type="button" onClick={(e) => { e.stopPropagation(); advance(i); }} title={nextStatus(i) ? `Mark ${statusLabel(nextStatus(i)!, i.kind)}` : undefined} className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${statusStyle(i.status)}`}>{statusLabel(i.status, i.kind)}{nextStatus(i) ? ' ›' : ''}</button></td>
                    </tr>
                  ))}
                  {shown.length === 0 && <tr><td colSpan={5} className="px-3 py-6 text-center text-text-muted text-sm">Nothing here.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {/* Add / edit */}
      {draft && (
        <Modal
          isOpen
          onClose={() => setDraft(null)}
          title={draft.id ? 'Edit plan' : `Plan for ${client.companyName || client.name}`}
          size={isContent(draft.kind) ? '4xl' : 'lg'}
          footer={
            <div className="flex w-full items-center gap-2">
              {draft.id && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Delete this plan?')) {
                      onDelete(draft.id!);
                      setDraft(null);
                    }
                  }}
                  className="mr-auto inline-flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20"
                >
                  <Trash2 className="w-4 h-4" /> Delete
                </button>
              )}
              <button type="button" onClick={() => setDraft(null)} className="ml-auto px-4 py-2 rounded-lg border border-border-base dark:border-slate-600 text-sm">
                Cancel
              </button>
              <button type="button" onClick={() => save()} className="px-4 py-2 rounded-lg bg-secondary-accent text-secondary-accent-text text-sm font-semibold">
                Save
              </button>
            </div>
          }
        >
          <form onSubmit={save} className={isContent(draft.kind) ? 'grid md:grid-cols-2 gap-x-6 gap-y-4 items-start' : 'space-y-4'}>
            {/* Left column: the basics */}
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold text-text-muted mb-1.5">What is it?</p>
                <div className="flex flex-wrap gap-2">
                  {planKinds.map((k) => (
                    <button key={k} type="button" onClick={() => setDraft({ ...draft, kind: k, status: statusFlow(k).includes(draft.status) ? draft.status : 'Idea' })} className={chip(draft.kind === k)}>
                      {k}
                    </button>
                  ))}
                </div>
              </div>
              <label className="block space-y-1 text-xs font-semibold text-text-muted">
                Title
                <input
                  className={input}
                  autoFocus
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  placeholder={isContent(draft.kind) ? 'e.g. Diwali offer reel' : draft.kind === 'Meeting' ? 'e.g. Monthly report call' : 'e.g. Shop photo shoot'}
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-semibold text-text-muted">
                  Date
                  <input className={input} type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
                </label>
                <label className="space-y-1 text-xs font-semibold text-text-muted">
                  Time (optional)
                  <input className={input} type="time" value={draft.time} onChange={(e) => setDraft({ ...draft, time: e.target.value })} />
                </label>
              </div>
              {isContent(draft.kind) && (
                <div>
                  <p className="text-xs font-semibold text-text-muted mb-1.5">Where</p>
                  <div className="flex flex-wrap gap-2">
                    {PLATFORMS.map((p) => {
                      const on = draft.platforms.includes(p);
                      const Ic = PLATFORM_ICON[p];
                      return (
                        <button
                          key={p}
                          type="button"
                          title={p}
                          aria-label={p}
                          aria-pressed={on}
                          onClick={() =>
                            setDraft({ ...draft, platforms: on ? draft.platforms.filter((x) => x !== p) : [...draft.platforms, p] })
                          }
                          className={`w-10 h-10 grid place-items-center rounded-full border transition ${on ? 'border-transparent shadow-sm ring-2 ring-[#fcb632]/30' : 'text-text-muted border-border-base dark:border-slate-600 bg-cardbg dark:bg-slate-800 hover:border-slate-400'}`}
                          style={on ? { backgroundColor: '#fcb632', color: '#001d21' } : undefined}
                        >
                          <Ic className="w-5 h-5" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <div>
                <p className="text-xs font-semibold text-text-muted mb-1.5">Status</p>
                <div className="flex flex-wrap gap-2">
                  {statusFlow(draft.kind).map((s) => (
                    <button key={s} type="button" onClick={() => setDraft({ ...draft, status: s })} className={chip(draft.status === s)}>
                      {statusLabel(s, draft.kind)}
                    </button>
                  ))}
                </div>
              </div>
              <label className="block space-y-1 text-xs font-semibold text-text-muted">
                {isContent(draft.kind) ? 'Internal notes (optional)' : 'Notes'}
                <textarea
                  rows={2}
                  className={`${input} h-auto py-2`}
                  value={draft.notes}
                  onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                  placeholder={isContent(draft.kind) ? 'Private notes for your team…' : 'Place, who is coming, what to bring…'}
                />
              </label>
            </div>

            {/* Right column: content + sharing (only for content kinds) */}
            {isContent(draft.kind) && (
              <div className="space-y-4">
                <div className="space-y-3 rounded-xl border border-border-base dark:border-slate-700 p-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-text-muted">Content</p>
                  <label className="block space-y-1 text-xs font-semibold text-text-muted">
                    Hook (first line)
                    <input className={input} value={draft.hook} onChange={(e) => setDraft({ ...draft, hook: e.target.value })} placeholder="Scroll-stopping first line…" />
                  </label>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-text-muted">Script</span>
                      {draft.script.trim() && (
                        <button
                          type="button"
                          onClick={() => { setScriptPopup(true); setCopied(false); }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-secondary-accent hover:underline"
                        >
                          <Eye className="w-3.5 h-3.5" /> View full
                        </button>
                      )}
                    </div>
                    <textarea rows={7} className={`${input} h-auto py-2`} value={draft.script} onChange={(e) => setDraft({ ...draft, script: e.target.value })} placeholder="Full script / what to say, line by line…" />
                  </div>
                  <label className="block space-y-1 text-xs font-semibold text-text-muted">
                    Caption
                    <textarea rows={3} className={`${input} h-auto py-2`} value={draft.caption} onChange={(e) => setDraft({ ...draft, caption: e.target.value })} placeholder="Caption + hashtags…" />
                  </label>
                  <label className="block space-y-1 text-xs font-semibold text-text-muted">
                    Call to action
                    <input className={input} value={draft.cta} onChange={(e) => setDraft({ ...draft, cta: e.target.value })} placeholder="e.g. Call now · WhatsApp · Visit us" />
                  </label>
                </div>
                <label className="block space-y-1 text-xs font-semibold text-text-muted">
                  Design preview link (Canva / Drive) · client approves it in their portal
                  <input className={input} value={draft.previewUrl} onChange={(e) => setDraft({ ...draft, previewUrl: e.target.value })} placeholder="https://www.canva.com/design/…" inputMode="url" />
                </label>
                <label className="block space-y-1 text-xs font-semibold text-text-muted">
                  Post link (after it goes live) · marks it Posted
                  <input className={input} value={draft.postUrl} onChange={(e) => setDraft({ ...draft, postUrl: e.target.value })} placeholder="https://www.instagram.com/p/…" inputMode="url" />
                  {draft.postUrl.trim() && draft.status !== 'Done' && (
                    <span className="block text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">Saving will mark this Posted ✓</span>
                  )}
                </label>
                {draft.clientComment && (
                  <div className={`rounded-lg p-3 text-sm ${draft.changeRequested ? 'bg-amber-50 border border-amber-300 dark:bg-amber-400/10' : 'bg-slate-50 dark:bg-slate-800 border border-border-base dark:border-slate-700'}`}>
                    <p className="font-semibold">{draft.changeRequested ? '✏️ Client asked for a change' : '💬 Client note'}</p>
                    <p className="mt-0.5">“{draft.clientComment}”</p>
                    {draft.changeRequested && (
                      <button type="button" onClick={() => setDraft({ ...draft, changeRequested: false })} className="mt-2 text-xs font-bold underline">
                        Mark change as done
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Non-content client note (shoot / meeting) */}
            {!isContent(draft.kind) && draft.clientComment && (
              <div className={`rounded-lg p-3 text-sm ${draft.changeRequested ? 'bg-amber-50 border border-amber-300 dark:bg-amber-400/10' : 'bg-slate-50 dark:bg-slate-800 border border-border-base dark:border-slate-700'}`}>
                <p className="font-semibold">{draft.changeRequested ? '✏️ Client asked for a change' : '💬 Client note'}</p>
                <p className="mt-0.5">“{draft.clientComment}”</p>
              </div>
            )}

            {error && <p className="text-xs text-rose-600 md:col-span-2">{error}</p>}
            <button type="submit" className="hidden" />
          </form>
        </Modal>
      )}
      {bulkOpen && (
        <BulkPlanModal
          isOpen
          onClose={() => setBulkOpen(false)}
          client={client}
          month={month}
          existing={items}
          onAdd={(list) => list.forEach(onSave)}
        />
      )}
      {removeOpen && (
        <Modal isOpen onClose={() => setRemoveOpen(false)} title={`Bulk remove · ${client.companyName || client.name}`} size="md">
          <div className="space-y-4">
            <p className="text-sm text-text-muted">
              Delete calendar posts so you can re-upload fresh. This <b className="text-rose-600">cannot be undone</b>. Pick what to remove:
            </p>
            <div className="grid gap-2">
              <button
                type="button"
                disabled={monthItems.length === 0}
                onClick={() => { if (window.confirm(`Remove all ${monthItems.length} posts in ${monthName}? This cannot be undone.`)) { monthItems.forEach((i) => onDelete(i.id)); setRemoveOpen(false); } }}
                className="flex items-center justify-between gap-3 rounded-xl border border-border-base dark:border-slate-600 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
              >
                <span className="text-sm font-semibold text-text-base dark:text-slate-200">Remove this month ({monthName})</span>
                <span className="text-xs font-bold text-rose-600">{monthItems.length} posts</span>
              </button>
              <button
                type="button"
                disabled={items.length === 0}
                onClick={() => { if (window.confirm(`Remove ALL ${items.length} posts for ${client.companyName || client.name} (every month)? This cannot be undone.`)) { items.forEach((i) => onDelete(i.id)); setRemoveOpen(false); } }}
                className="flex items-center justify-between gap-3 rounded-xl border border-rose-300 dark:border-rose-500/40 px-4 py-3 text-left hover:bg-rose-50 dark:hover:bg-rose-500/10 disabled:opacity-40"
              >
                <span className="text-sm font-semibold text-rose-600">Remove everything (all months)</span>
                <span className="text-xs font-bold text-rose-600">{items.length} posts</span>
              </button>
            </div>
            <p className="text-xs text-text-muted">Tip: after removing, use <b>Bulk add → From Claude → Upload content CSV</b> to put the full posts back with their scripts.</p>
          </div>
        </Modal>
      )}
      {scriptPopup && draft && (() => {
        const rows = parseScriptRows(draft.script);
        const meta = [
          draft.kind,
          draft.date ? new Date(`${draft.date}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) + (draft.time ? ` · ${draft.time}` : '') : '',
          draft.platforms?.length ? draft.platforms.join(' · ') : '',
        ].filter(Boolean);
        return (
          <Modal isOpen onClose={() => setScriptPopup(false)} title="Script" size="2xl" overrideZIndex="z-[1100]">
            <div className="space-y-4">
              {/* Document "paper" */}
              <div className="rounded-xl overflow-hidden border border-border-base dark:border-slate-700 shadow-sm max-h-[72vh] overflow-y-auto" style={{ backgroundColor: '#faf6ed', color: '#001d21' }}>
                <div className="flex items-center justify-between px-5 py-3" style={{ backgroundColor: '#001d21' }}>
                  <span className="text-sm font-semibold" style={{ color: '#faf6ed' }}>Script</span>
                  <span className="text-[11px] font-semibold tracking-wide" style={{ color: '#fcb632' }}>{(client.companyName || client.name || '').toUpperCase()}</span>
                </div>
                <div className="p-5 sm:p-6">
                  <div className="text-lg font-extrabold leading-snug">{draft.title || 'Untitled'}</div>
                  <div className="flex flex-wrap gap-1.5 mt-2.5">
                    <span className="text-[11px] font-bold rounded-md px-2 py-0.5" style={{ backgroundColor: '#001d21', color: '#fcb632' }}>{draft.kind}</span>
                    {meta.slice(1).map((m, i) => (
                      <span key={i} className="text-[11px] font-semibold rounded-md px-2 py-0.5" style={{ backgroundColor: 'rgba(0,29,33,0.07)' }}>{m}</span>
                    ))}
                  </div>

                  {draft.hook?.trim() && (
                    <div className="mt-4 rounded-r-lg px-3.5 py-2.5" style={{ borderLeft: '3px solid #fcb632', backgroundColor: 'rgba(252,182,50,0.12)' }}>
                      <div className="text-[10px] font-bold tracking-wider" style={{ color: '#8a6d1f' }}>HOOK (first 3 sec)</div>
                      <div className="text-sm font-semibold mt-0.5">{draft.hook}</div>
                    </div>
                  )}

                  <div className="text-[10px] font-bold tracking-wider mt-5 mb-2" style={{ color: '#6b7064' }}>SCRIPT</div>
                  {rows.length > 0 ? (
                    <div className="rounded-lg overflow-hidden" style={{ border: '1px solid #e2dcc9' }}>
                      <div className="grid text-[10px] font-bold tracking-wide" style={{ gridTemplateColumns: '62px 1fr 150px', backgroundColor: '#001d21', color: '#cfe3e0' }}>
                        <div className="px-2.5 py-2">TIME</div>
                        <div className="px-2.5 py-2" style={{ borderLeft: '1px solid rgba(255,255,255,0.12)' }}>VOICE (kya bolna hai)</div>
                        <div className="px-2.5 py-2" style={{ borderLeft: '1px solid rgba(255,255,255,0.12)' }}>ON SCREEN</div>
                      </div>
                      {rows.map((r, i) => (
                        <div key={i} className="grid text-[12.5px] leading-normal" style={{ gridTemplateColumns: '62px 1fr 150px', backgroundColor: '#fff', borderTop: i ? '1px solid #eee' : 'none' }}>
                          <div className="px-2.5 py-2.5 font-bold" style={{ color: '#0f6e56' }}>{r.time}</div>
                          <div className="px-2.5 py-2.5" style={{ borderLeft: '1px solid #eee' }}>{r.voice}</div>
                          <div className="px-2.5 py-2.5 italic" style={{ borderLeft: '1px solid #eee', color: '#5e5e5e' }}>{r.screen || '—'}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-lg px-4 py-3 whitespace-pre-wrap text-[14px] leading-7" style={{ backgroundColor: '#fff', border: '1px solid #e2dcc9' }}>{draft.script}</div>
                  )}

                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => copyScript(draft.script || '')} className={`px-3 py-1.5 rounded-lg border text-sm font-semibold inline-flex items-center gap-1.5 ${copied ? 'border-emerald-500 text-emerald-600' : 'border-border-base dark:border-slate-600'}`}>
                  {copied ? <><Check className="w-3.5 h-3.5" /> Copied</> : <><Copy className="w-3.5 h-3.5" /> Copy script</>}
                </button>
                <button type="button" onClick={() => setScriptPopup(false)} className="px-3 py-1.5 rounded-lg bg-secondary-accent text-secondary-accent-text text-sm font-semibold">Close</button>
              </div>
            </div>
          </Modal>
        );
      })()}
    </div>
  );
};
