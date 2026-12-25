import React, { useMemo, useState } from 'react';
import { CheckCircle2, AlertTriangle, ClipboardPaste, Table2, Repeat, Plus, Trash2, Sparkles, Upload, Download } from 'lucide-react';
import type { Client, ClientPlanItem, PlanKind } from '../../types';
import { planKinds } from '../../types';
import { Modal } from '../common/Modal';
import { dayKey, isContent, kindEmoji } from './planUtils';

/**
 * Add many calendar items at once, three ways:
 *  1. Paste a list:  Date | Type | Title | Platforms | Time   (one per line;
 *     "|" or a tab from Excel / Google Sheets both work)
 *  2. Fill a table
 *  3. Repeat pattern: e.g. "Post every Mon, Wed, Fri this month"
 * Everything is previewed with ✅ / ⚠️ before it is saved.
 */

const PLATFORMS = ['Instagram', 'Facebook', 'YouTube', 'Google', 'LinkedIn', 'WhatsApp', 'Website'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const SAMPLE = `25 Oct | Reel | Diwali offer reel | Instagram, Facebook | 6 pm
27 Oct | Post | Student result post | Instagram
28 Oct | Shoot | Classroom photo shoot | | 11 am
30 Oct | Meeting | Monthly review call | | 4 pm`;

const CLAUDE_SAMPLE = `Type: Reel
Title: Christmas offer reel
Date: 25 Dec 2026
Time: 7 PM
Where: Instagram, Facebook
Hook: Is Christmas, ek gift jo saal bhar yaad rahega
Script:
Scene 1: Patient muskura ke bahar aata hai
Scene 2: Doctor offer batate hain
Caption: Merry Christmas! Aaj hi book karein. #Agra #EyeCare
CTA: WhatsApp 95573 38487
---
Type: Post
Title: Winter eye-care tip
Date: 27 Dec 2026
Where: Instagram
Hook: Thand mein aankhein kyun dukhti hain?
Caption: 3 easy tips. #EyeCare #Agra
CTA: Call now`;

type Row = { date: string; kind: PlanKind | ''; title: string; platforms: string[]; time: string; problems: string[]; duplicate?: boolean; /** id of the post already in the calendar it matches (for "update existing") */ existingId?: string; /** what is typed in the table's platforms box */ pText?: string; /** full content, when a row came from the Claude paste tab */ content?: ContentPatch };

// The list format, and a CSV template a user can open in Excel / Google Sheets.
const LIST_FORMAT = 'Date | Type | Title | Platforms | Time';
const CSV_TEMPLATE = `Date,Type,Title,Platforms,Time
25 Oct,Reel,Diwali offer reel,"Instagram, Facebook",6 pm
27 Oct,Post,Student result post,Instagram,
28 Oct,Shoot,Classroom photo shoot,,11 am
30 Oct,Meeting,Monthly review call,,4 pm`;

// A content sheet (with Hook/Script/Caption) a user can fill in Excel/Sheets.
const CONTENT_CSV_TEMPLATE = `Type,Title,Date,Time,Where,Hook,Script,Caption,CTA
Reel,Christmas offer reel,25 Dec 2026,7:00 PM,"Instagram, Facebook","Is Christmas ek gift jo yaad rahega","Scene 1: Patient muskura ke bahar aata hai
Scene 2: Doctor offer batate hain","Merry Christmas! Aaj hi book karein. #Agra",WhatsApp 95573 38487`;

/** Parse a whole CSV into rows of cells, honouring "quoted fields" that may
 *  contain commas AND line breaks (so a multi-line script stays one cell). */
function parseCsv(text: string): string[][] {
  const s = text.replace(/\r\n?/g, '\n');
  const rows: string[][] = [];
  let row: string[] = [], cur = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { if (ch === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some((c) => c !== ''));
}

/** Does this sheet carry full content (hook / script / caption)? */
function headerIsContent(header: string[]): boolean {
  const h = header.map((c) => c.toLowerCase());
  return h.includes('hook') || h.includes('script') || h.includes('caption');
}

/** A simple Date|Type|Title|Platforms|Time sheet → the pipe list the parser reads. */
function csvRowsToListText(rows: string[][]): string {
  const start = rows.length && /^date$/i.test(rows[0][0] || '') ? 1 : 0;
  return rows.slice(start).map((cells) => cells.join(' | ')).join('\n');
}

/** A full-content sheet → the labelled blocks the "From Claude" parser reads. */
function csvRowsToContentText(rows: string[][]): string {
  if (rows.length < 2) return '';
  const header = rows[0].map((c) => c.toLowerCase());
  const idx = (name: string) => header.indexOf(name);
  const order: [string, string][] = [['type', 'Type'], ['title', 'Title'], ['date', 'Date'], ['time', 'Time'], ['where', 'Where'], ['platforms', 'Where'], ['hook', 'Hook'], ['script', 'Script'], ['caption', 'Caption'], ['cta', 'CTA'], ['notes', 'Notes']];
  const blocks: string[] = [];
  for (let r = 1; r < rows.length; r++) {
    const cells = rows[r];
    const lines: string[] = [];
    const used = new Set<string>();
    for (const [col, label] of order) {
      const i = idx(col);
      if (i < 0 || used.has(label)) continue;
      const v = (cells[i] || '').trim();
      if (!v) continue;
      used.add(label);
      lines.push(/\n/.test(v) ? `${label}:\n${v}` : `${label}: ${v}`);
    }
    if (lines.length) blocks.push(lines.join('\n'));
  }
  return blocks.join('\n---\n');
}

/** Download a string as a file (used for the CSV template). */
function downloadText(name: string, content: string, type = 'text/csv;charset=utf-8') {
  try {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click();
    document.body.removeChild(a); URL.revokeObjectURL(url);
  } catch { /* ignore */ }
}

/* ------------------------------------------------------------- parsing */

const pad = (n: number) => String(n).padStart(2, '0');

/** "25 Oct", "Oct 25", "25/10", "25-10-2026", "2026-10-25" → "2026-10-25". */
export function parseDay(raw: string, ref: Date): string | null {
  const s = raw.trim().toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, '$1').replace(/,/g, ' ');
  if (!s) return null;
  let y: number | null = null;
  let m: number | null = null;
  let d: number | null = null;
  let r: RegExpMatchArray | null;
  if ((r = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) [y, m, d] = [+r[1], +r[2], +r[3]];
  else if ((r = s.match(/^(\d{1,2})\s*[/.\-]\s*(\d{1,2})(?:\s*[/.\-]\s*(\d{2,4}))?$/))) [d, m, y] = [+r[1], +r[2], r[3] ? +r[3] : null];
  else if ((r = s.match(/^(\d{1,2})\s*[- ]?\s*([a-z]{3,})\.?(?:\s*[- ]?\s*(\d{2,4}))?$/))) {
    d = +r[1];
    m = MONTHS.indexOf(r[2].slice(0, 3)) + 1 || null;
    y = r[3] ? +r[3] : null;
  } else if ((r = s.match(/^([a-z]{3,})\.?\s*(\d{1,2})(?:\s+(\d{2,4}))?$/))) {
    m = MONTHS.indexOf(r[1].slice(0, 3)) + 1 || null;
    d = +r[2];
    y = r[3] ? +r[3] : null;
  }
  if (!m || !d || m > 12 || d > 31) return null;
  if (y !== null && y < 100) y += 2000;
  if (y === null) {
    // No year written: the shown month's year, or next year if that date is long gone.
    y = ref.getFullYear();
    const guess = new Date(y, m - 1, d);
    if (guess.getTime() < ref.getTime() - 120 * 864e5) y += 1;
  }
  const dt = new Date(y, m - 1, d);
  if (dt.getMonth() !== m - 1) return null; // e.g. 31 Feb
  return dayKey(dt);
}

/** "6 pm", "6:30pm", "18:00", "11 am" → "18:00". */
export function parseTime(raw: string): string | null {
  const s = raw.trim().toLowerCase().replace(/\./g, ':');
  const r = s.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
  if (!r) return null;
  let h = +r[1];
  const min = r[2] ? +r[2] : 0;
  if (!r[3] && !r[2]) return null; // a lone number is not a time
  if (r[3] === 'pm' && h < 12) h += 12;
  if (r[3] === 'am' && h === 12) h = 0;
  if (h > 23 || min > 59) return null;
  return `${pad(h)}:${pad(min)}`;
}

export function parseKind(raw: string): PlanKind | null {
  const s = raw.trim().toLowerCase();
  if (!s) return null;
  if (/^(post|photo|image|carousel|creative)s?$/.test(s)) return 'Post';
  if (/^(reel|video|short|youtube|yt|long)s?$/.test(s)) return 'Reel';
  if (/^stor(y|ies)$/.test(s)) return 'Story';
  if (/^(ad|ads|advert|campaign)$/.test(s)) return 'Ad';
  if (/^shoots?$/.test(s)) return 'Shoot';
  if (/^(meeting|meet|call)s?$/.test(s)) return 'Meeting';
  if (/^other$/.test(s)) return 'Other';
  return null;
}

const PLATFORM_ALIASES: Record<string, string> = {
  instagram: 'Instagram', insta: 'Instagram', ig: 'Instagram',
  facebook: 'Facebook', fb: 'Facebook',
  youtube: 'YouTube', yt: 'YouTube',
  google: 'Google', gmb: 'Google', gbp: 'Google', maps: 'Google',
  linkedin: 'LinkedIn',
  whatsapp: 'WhatsApp', wa: 'WhatsApp',
  website: 'Website', web: 'Website', site: 'Website',
};

/** "Insta, FB" → ["Instagram", "Facebook"]; null if any word is not a platform. */
export function parsePlatforms(raw: string): string[] | null {
  const parts = raw.split(/[,/+&]| and /i).map((p) => p.trim().toLowerCase()).filter(Boolean);
  if (!parts.length) return [];
  const out = parts.map((p) => PLATFORM_ALIASES[p]);
  return out.every(Boolean) ? [...new Set(out)] : null;
}

/* ------------------------------------------- fixed Techinfigo content format */

export type ContentPatch = { kind?: PlanKind; title?: string; date?: string; time?: string; platforms?: string[]; hook?: string; script?: string; caption?: string; cta?: string; notes?: string };

// The fixed content format — kept in the app so it is never lost.
export const CONTENT_TEMPLATE = [
  'Type: Reel',
  'Title: ',
  'Date: ',
  'Time: ',
  'Where: Instagram, Facebook',
  'Hook: ',
  'Script:',
  '',
  'Caption: ',
  'CTA: WhatsApp 95573 38487',
].join('\n');

const CONTENT_LABELS: Record<string, keyof ContentPatch> = {
  type: 'kind', format: 'kind',
  title: 'title', topic: 'title',
  date: 'date',
  time: 'time',
  where: 'platforms', platform: 'platforms', platforms: 'platforms',
  hook: 'hook',
  script: 'script',
  caption: 'caption', captions: 'caption',
  cta: 'cta', 'call to action': 'cta', 'call-to-action': 'cta',
  notes: 'notes', note: 'notes',
};
const MULTILINE_FIELDS = new Set(['script', 'caption', 'notes']);

/**
 * Parse one post written in the fixed Techinfigo content format, so a post
 * generated in chat can be pasted straight in and fill every field. Script,
 * Caption and Notes may span several lines, up to the next label.
 */
export function parseContentBlock(text: string, ref: Date): { patch: ContentPatch; filled: string[] } {
  const buf: Partial<Record<keyof ContentPatch, string[]>> = {};
  let cur: keyof ContentPatch | null = null;
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z][A-Za-z \-]*?)\s*:\s*(.*)$/);
    const key = m ? CONTENT_LABELS[m[1].trim().toLowerCase()] : undefined;
    if (m && key) {
      cur = key;
      if (!buf[key]) buf[key] = [];
      if (m[2].trim()) buf[key]!.push(m[2]);
    } else if (cur && MULTILINE_FIELDS.has(cur)) {
      buf[cur]!.push(line);
    } else if (cur && buf[cur] && buf[cur]!.length === 0) {
      buf[cur]!.push(line);
    }
  }
  const patch: ContentPatch = {};
  const filled: string[] = [];
  for (const k of Object.keys(buf) as (keyof ContentPatch)[]) {
    const v = buf[k]!.join('\n').trim();
    if (!v) continue;
    if (k === 'kind') { const kk = parseKind(v); if (kk) { patch.kind = kk; filled.push('Type'); } }
    else if (k === 'date') { const d = parseDay(v, ref); if (d) { patch.date = d; filled.push('Date'); } }
    else if (k === 'time') { const t = parseTime(v); if (t) { patch.time = t; filled.push('Time'); } }
    else if (k === 'platforms') { const p = parsePlatforms(v); if (p && p.length) { patch.platforms = p; filled.push('Where'); } }
    else { (patch as Record<string, string>)[k] = v; filled.push(k.charAt(0).toUpperCase() + k.slice(1)); }
  }
  return { patch, filled };
}

/** Split a paste of several posts into blocks: on a "---" line, or before each "Type:". */
export function splitContentBlocks(text: string): string[] {
  const byRule = text.split(/\n\s*-{3,}\s*\n/);
  const blocks: string[] = [];
  for (const chunk of byRule) {
    const parts = chunk.split(/\n(?=\s*(?:type|format)\s*:)/i);
    for (const p of parts) if (p.trim()) blocks.push(p.trim());
  }
  return blocks;
}

export function parseLine(line: string, ref: Date): Row {
  const cells = (line.includes('|') ? line.split('|') : line.includes('\t') ? line.split('\t') : line.split(/\s{2,}|;/)).map((c) => c.trim());
  const [dRaw = '', kRaw = '', tRaw = '', ...rest] = cells;
  const problems: string[] = [];
  const date = parseDay(dRaw, ref);
  if (!date) problems.push(`Date "${dRaw}" not understood`);
  const kind = parseKind(kRaw);
  if (!kind) problems.push(`Type "${kRaw}" not understood (use Post, Reel, Story, Ad, Shoot, Meeting, Other)`);
  const title = tRaw;
  if (!title) problems.push('Title missing');
  let time = '';
  let platforms: string[] | null = null;
  for (const cell of rest) {
    if (!cell) continue;
    const t = parseTime(cell);
    if (t) {
      time = t;
      continue;
    }
    const p = parsePlatforms(cell);
    if (p) platforms = [...(platforms || []), ...p];
    else problems.push(`"${cell}" not understood (platform or time?)`);
  }
  return { date: date || '', kind: kind || '', title, platforms: platforms ?? [], time, problems };
}

/* ---------------------------------------------------------------- modal */

type Tab = 'paste' | 'claude' | 'table' | 'repeat';

export const BulkPlanModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  /** Fixed client (client page). Without it a client picker is shown (main calendar). */
  client?: Client;
  clients?: Client[];
  /** The month on screen; used for dates without a year and for repeat patterns. */
  month: Date;
  existing: ClientPlanItem[];
  onAdd: (items: ClientPlanItem[]) => void;
}> = ({ isOpen, onClose, client, clients = [], month, existing, onAdd }) => {
  const [tab, setTab] = useState<Tab>('paste');
  const [clientId, setClientId] = useState(client?.id || '');
  const [text, setText] = useState('');
  const [claudeText, setClaudeText] = useState('');
  const [fileMsg, setFileMsg] = useState('');
  const [rows, setRows] = useState<Row[]>(() => Array.from({ length: 5 }, () => emptyRow()));
  // repeat pattern
  const [rKind, setRKind] = useState<PlanKind>('Post');
  const [rDays, setRDays] = useState<number[]>([1, 3, 5]);
  const [rTime, setRTime] = useState('');
  const [rPlatforms, setRPlatforms] = useState<string[]>(['Instagram']);
  const [rMonth, setRMonth] = useState(() => `${month.getFullYear()}-${pad(month.getMonth() + 1)}`);

  const ref = useMemo(() => new Date(month.getFullYear(), month.getMonth(), 1), [month]);
  const who = client || clients.find((c) => c.id === clientId);

  // Rows that would be saved, from whichever tab is open.
  const candidates: Row[] = useMemo(() => {
    const list =
      tab === 'paste'
        ? text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => parseLine(l, ref))
        : tab === 'claude'
        ? splitContentBlocks(claudeText).map((block) => {
            const { patch } = parseContentBlock(block, ref);
            const problems: string[] = [];
            if (!patch.date) problems.push('Date missing / not understood');
            if (!patch.kind) problems.push('Type missing (Post, Reel, Story, Ad, Shoot, Meeting)');
            if (!patch.title) problems.push('Title missing');
            return { date: patch.date || '', kind: patch.kind || '', title: patch.title || '', platforms: patch.platforms || [], time: patch.time || '', problems, content: patch } as Row;
          })
        : rows.filter((r) => r.title.trim() || r.date).map((r) => checkRow(r));
    return list.map((r) => {
      const match = who && r.problems.length === 0 ? existing.find((e) => e.clientId === who.id && e.date === r.date && e.kind === r.kind && e.title.trim().toLowerCase() === r.title.trim().toLowerCase()) : undefined;
      return { ...r, duplicate: !!match, existingId: match?.id };
    });
  }, [tab, text, claudeText, rows, ref, existing, who]);

  // When on, posts already in the calendar are UPDATED with the uploaded content
  // instead of being skipped (so re-uploading a sheet refreshes script/caption).
  const [updateExisting, setUpdateExisting] = useState(false);
  const rowHasContent = (r: Row) => !!(r.content && (r.content.hook || r.content.script || r.content.caption || r.content.cta || r.content.notes));

  const good = candidates.filter((r) => r.problems.length === 0 && (!r.duplicate || (updateExisting && r.existingId)));
  const bad = candidates.filter((r) => r.problems.length > 0);
  const dupCount = candidates.filter((r) => r.duplicate).length;
  const updatableCount = candidates.filter((r) => r.duplicate && r.existingId && rowHasContent(r)).length;

  // One uploader for both tabs: a content sheet (Hook/Script/Caption) routes to
  // the "From Claude" tab; a simple list routes to "Paste list".
  const handleUpload = (file: File | undefined) => {
    setFileMsg('');
    if (!file) return;
    if (/\.xlsx?$/i.test(file.name)) { setFileMsg('Excel file: in Excel use File → Save As → CSV (UTF-8), then upload that CSV.'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result || '');
      const isCsv = /\.csv$/i.test(file.name);
      const rows = isCsv ? parseCsv(raw) : raw.split(/\r?\n/).filter((l) => l.trim()).map((l) => l.split(/\t|\|/).map((c) => c.trim()));
      if (!rows.length) { setFileMsg('That file looked empty.'); return; }
      if (headerIsContent(rows[0])) {
        setClaudeText(csvRowsToContentText(rows));
        setTab('claude');
        setFileMsg(`Loaded "${file.name}" as content — ${Math.max(0, rows.length - 1)} posts. Check the preview below, then Add.`);
      } else {
        setText(isCsv ? csvRowsToListText(rows) : raw);
        setTab('paste');
        setFileMsg(`Loaded "${file.name}". Check the preview below, then Add.`);
      }
    };
    reader.readAsText(file);
  };

  const save = () => {
    if (!who || !good.length) return;
    const now = new Date().toISOString();
    const contentFields = (r: Row) => ({
      ...(r.content && isContent(r.kind as PlanKind)
        ? {
            ...(r.content.hook?.trim() ? { hook: r.content.hook.trim() } : {}),
            ...(r.content.script?.trim() ? { script: r.content.script.trim() } : {}),
            ...(r.content.caption?.trim() ? { caption: r.content.caption.trim() } : {}),
            ...(r.content.cta?.trim() ? { cta: r.content.cta.trim() } : {}),
          }
        : {}),
      ...(r.content?.notes?.trim() ? { notes: r.content.notes.trim() } : {}),
    });
    onAdd(
      good.map((r, i) => {
        // Update a post already in the calendar: keep its id/status, refresh content.
        if (updateExisting && r.existingId) {
          const old = existing.find((e) => e.id === r.existingId);
          if (old) return { ...old, time: r.time || old.time, platforms: isContent(r.kind as PlanKind) && r.platforms.length ? r.platforms : old.platforms, ...contentFields(r), updatedAt: now };
        }
        return {
          id: `plan-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          clientId: who.id,
          date: r.date,
          time: r.time || undefined,
          kind: r.kind as PlanKind,
          title: r.title.trim(),
          platforms: isContent(r.kind as PlanKind) ? (r.platforms.length ? r.platforms : ['Instagram']) : [],
          status: 'Idea' as const,
          ...contentFields(r),
          createdAt: now,
          updatedAt: now,
        };
      }),
    );
    onClose();
  };

  const makeRepeat = () => {
    const [y, m] = rMonth.split('-').map(Number);
    const days = new Date(y, m, 0).getDate();
    const out: Row[] = [];
    let n = 1;
    for (let d = 1; d <= days; d++) {
      const dt = new Date(y, m - 1, d);
      if (!rDays.includes(dt.getDay())) continue;
      if (dayKey(dt) < dayKey(new Date())) continue; // no dates that have already gone
      out.push({ date: dayKey(dt), kind: rKind, title: `${rKind} ${n++}`, platforms: isContent(rKind) ? rPlatforms : [], time: rTime, problems: [] });
    }
    setRows(out.length ? out : [emptyRow()]);
    setTab('table');
  };

  const setRow = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const input =
    'w-full h-10 px-3 rounded-lg border border-border-base dark:border-slate-600 bg-white dark:bg-slate-800 text-sm text-text-base dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-secondary-accent/50';
  const chip = (on: boolean) =>
    `px-3 py-1.5 rounded-full text-xs font-semibold border ${
      on ? 'bg-slate-900 text-white border-slate-900 dark:bg-amber-400 dark:text-slate-900 dark:border-amber-400' : 'border-border-base dark:border-slate-600 text-text-muted'
    }`;
  const tabBtn = (t: Tab, icon: React.ReactNode, label: string) => (
    <button
      type="button"
      onClick={() => { setTab(t); setFileMsg(''); }}
      aria-pressed={tab === t}
      className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold transition ${
        tab === t ? 'bg-secondary-accent text-secondary-accent-text shadow ring-2 ring-secondary-accent/40' : 'text-text-muted hover:text-text-heading'
      }`}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="3xl"
      title={who ? `Bulk add · ${who.companyName || who.name}` : 'Bulk add to a client calendar'}
      footer={
        <div className="flex flex-col gap-2 w-full">
          {updatableCount > 0 && (
            <label className="flex items-start gap-2 text-xs font-semibold text-text-base dark:text-slate-200 cursor-pointer">
              <input type="checkbox" checked={updateExisting} onChange={(e) => setUpdateExisting(e.target.checked)} className="mt-0.5 accent-secondary-accent" />
              <span>Update the {updatableCount} post{updatableCount === 1 ? '' : 's'} already in the calendar with this content (refresh script / caption / CTA) instead of skipping them.</span>
            </label>
          )}
          <div className="flex flex-wrap items-center gap-3 w-full">
            <p className="text-sm text-text-muted mr-auto">
              {good.length} ready{updateExisting && updatableCount > 0 ? <span className="text-emerald-600 font-semibold"> ({updatableCount} will update)</span> : null}
              {bad.length ? <span className="text-rose-600 font-semibold"> · {bad.length} need fixing</span> : null}
              {!updateExisting && dupCount ? <span> · {dupCount} already in calendar (skipped)</span> : null}
            </p>
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-border-base dark:border-slate-600 text-sm font-semibold">
              Cancel
            </button>
            <button
              type="button"
              onClick={save}
              disabled={!who || !good.length}
              className="px-4 py-2 rounded-lg bg-secondary-accent text-secondary-accent-text text-sm font-semibold disabled:opacity-40"
            >
              {updateExisting && updatableCount > 0 ? `Save ${good.length}` : `Add ${good.length}`} item{good.length === 1 ? '' : 's'}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {!client && (
          <label className="block">
            <span className="text-sm font-semibold text-text-heading dark:text-white">Client</span>
            <select value={clientId} onChange={(e) => setClientId(e.target.value)} className={`${input} mt-1`}>
              <option value="">Pick a client…</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.companyName ? `${c.companyName} (${c.name})` : c.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="flex gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          {tabBtn('paste', <ClipboardPaste className="w-4 h-4" />, 'Paste list')}
          {tabBtn('claude', <Sparkles className="w-4 h-4" />, 'From Claude')}
          {tabBtn('table', <Table2 className="w-4 h-4" />, 'Fill table')}
          {tabBtn('repeat', <Repeat className="w-4 h-4" />, 'Repeat')}
        </div>

        {tab === 'paste' && (
          <div className="space-y-2">
            <p className="text-sm text-text-muted">
              One item per line: <b className="text-text-base dark:text-slate-200">{LIST_FORMAT}</b>. Platforms and time are optional. Upload a CSV / Excel sheet, or paste straight from Excel or Google Sheets.
            </p>

            {/* Upload + format buttons */}
            <div className="flex flex-wrap gap-2 text-xs">
              <label className="px-3 py-1.5 rounded-lg bg-secondary-accent text-secondary-accent-text font-semibold cursor-pointer inline-flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" /> Upload CSV / Excel
                <input
                  type="file"
                  accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
                  className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; handleUpload(f); }}
                />
              </label>
              <button type="button" onClick={() => downloadText('content-calendar-template.csv', CSV_TEMPLATE)} className="px-3 py-1.5 rounded-lg border border-border-base dark:border-slate-600 font-semibold inline-flex items-center gap-1.5">
                <Download className="w-3.5 h-3.5" /> Download Excel/CSV template
              </button>
              <button type="button" onClick={() => { navigator.clipboard?.writeText(CSV_TEMPLATE); setFileMsg('Format copied — paste it into Excel or Google Sheets, fill it, then upload the CSV.'); }} className="px-3 py-1.5 rounded-lg border border-border-base dark:border-slate-600 font-semibold">
                Copy format
              </button>
            </div>
            {fileMsg && <p className="text-xs text-secondary-accent font-semibold">{fileMsg}</p>}

            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={7}
              placeholder={SAMPLE}
              className="w-full px-3 py-2 rounded-lg border border-border-base dark:border-slate-600 bg-white dark:bg-slate-800 text-sm font-mono text-text-base dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-secondary-accent/50"
            />
            <div className="flex flex-wrap gap-2 text-xs">
              <button type="button" onClick={() => setText(SAMPLE)} className="px-3 py-1.5 rounded-lg border border-border-base dark:border-slate-600 font-semibold">
                Fill an example
              </button>
              {text && (
                <button type="button" onClick={() => { setText(''); setFileMsg(''); }} className="px-3 py-1.5 rounded-lg border border-border-base dark:border-slate-600 font-semibold">
                  Clear
                </button>
              )}
              <span className="text-text-muted self-center">Dates: 25 Oct · 25/10 · 2026-10-25 · Time: 6 pm · 18:00 · Platforms: Insta, FB, YT, Google…</span>
            </div>
          </div>
        )}

        {tab === 'claude' && (
          <div className="space-y-2">
            <p className="text-sm text-text-muted">
              Upload a <b className="text-text-base dark:text-slate-200">content CSV / Excel sheet</b> (columns: Type, Title, Date, Time, Where, Hook, Script, Caption, CTA), or paste posts in the fixed format. Content (Hook, Script, Caption, CTA) comes too and shows to the client. Separate pasted posts with <code className="font-mono">---</code> or start each with <code className="font-mono">Type:</code>.
            </p>

            <div className="flex flex-wrap gap-2 text-xs">
              <label className="px-3 py-1.5 rounded-lg bg-secondary-accent text-secondary-accent-text font-semibold cursor-pointer inline-flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" /> Upload content CSV / Excel
                <input
                  type="file"
                  accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
                  className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; handleUpload(f); }}
                />
              </label>
              <button type="button" onClick={() => downloadText('content-calendar-template.csv', CONTENT_CSV_TEMPLATE)} className="px-3 py-1.5 rounded-lg border border-border-base dark:border-slate-600 font-semibold inline-flex items-center gap-1.5">
                <Download className="w-3.5 h-3.5" /> Download content template
              </button>
            </div>
            {fileMsg && <p className="text-xs text-secondary-accent font-semibold">{fileMsg}</p>}

            <textarea
              value={claudeText}
              onChange={(e) => setClaudeText(e.target.value)}
              rows={10}
              placeholder={CLAUDE_SAMPLE}
              className="w-full px-3 py-2 rounded-lg border border-border-base dark:border-slate-600 bg-white dark:bg-slate-800 text-sm font-mono text-text-base dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-secondary-accent/50"
            />
            <div className="flex flex-wrap gap-2 text-xs">
              <button type="button" onClick={() => setClaudeText(CLAUDE_SAMPLE)} className="px-3 py-1.5 rounded-lg border border-border-base dark:border-slate-600 font-semibold">
                Fill an example
              </button>
              <button type="button" onClick={() => navigator.clipboard?.writeText(CONTENT_TEMPLATE)} className="px-3 py-1.5 rounded-lg border border-border-base dark:border-slate-600 font-semibold">
                Copy blank format
              </button>
              {claudeText && (
                <button type="button" onClick={() => { setClaudeText(''); setFileMsg(''); }} className="px-3 py-1.5 rounded-lg border border-border-base dark:border-slate-600 font-semibold">
                  Clear
                </button>
              )}
              <span className="text-text-muted self-center">Labels: Type · Title · Date · Time · Where · Hook · Script · Caption · CTA · Notes</span>
            </div>
          </div>
        )}

        {tab === 'table' && (
          <div className="space-y-2">
            <div className="hidden sm:grid grid-cols-[9rem_7.5rem_1fr_9rem_6.5rem_2rem] gap-2 text-xs font-semibold text-text-muted px-1">
              <span>Date</span>
              <span>Type</span>
              <span>Title</span>
              <span>Platforms</span>
              <span>Time</span>
              <span />
            </div>
            {rows.map((r, i) => {
              const c = checkRow(r);
              const touched = !!(r.title.trim() || r.date);
              return (
                <div key={i} className={`grid grid-cols-2 sm:grid-cols-[9rem_7.5rem_1fr_9rem_6.5rem_2rem] gap-2 p-2 sm:p-1 rounded-lg ${touched && c.problems.length ? 'bg-rose-50 dark:bg-rose-900/20' : 'sm:bg-transparent bg-slate-50 dark:bg-slate-800/40'}`}>
                  <input type="date" value={r.date} onChange={(e) => setRow(i, { date: e.target.value })} className={input} aria-label="Date" />
                  <select value={r.kind} onChange={(e) => setRow(i, { kind: e.target.value as PlanKind })} className={input} aria-label="Type">
                    {planKinds.map((k) => (
                      <option key={k} value={k}>
                        {kindEmoji[k]} {k}
                      </option>
                    ))}
                  </select>
                  <input value={r.title} onChange={(e) => setRow(i, { title: e.target.value })} placeholder="e.g. Diwali offer reel" className={`${input} col-span-2 sm:col-span-1`} aria-label="Title" />
                  <input
                    value={r.pText ?? r.platforms.join(', ')}
                    onChange={(e) => setRow(i, { pText: e.target.value, platforms: parsePlatforms(e.target.value) ?? r.platforms })}
                    placeholder={isContent((r.kind || 'Post') as PlanKind) ? 'Insta, FB' : '—'}
                    disabled={!!r.kind && !isContent(r.kind as PlanKind)}
                    className={`${input} disabled:opacity-40`}
                    aria-label="Platforms"
                  />
                  <input type="time" value={r.time} onChange={(e) => setRow(i, { time: e.target.value })} className={input} aria-label="Time" />
                  <button type="button" onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((_, j) => j !== i) : [emptyRow()]))} aria-label="Remove row" className="h-10 grid place-items-center text-text-muted hover:text-rose-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
            <button type="button" onClick={() => setRows((rs) => [...rs, ...Array.from({ length: 5 }, () => emptyRow(rs[rs.length - 1]))])} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border-base dark:border-slate-600 text-sm font-semibold">
              <Plus className="w-4 h-4" /> 5 more rows
            </button>
          </div>
        )}

        {tab === 'repeat' && (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="text-sm font-semibold">Type</span>
                <select value={rKind} onChange={(e) => setRKind(e.target.value as PlanKind)} className={`${input} mt-1`}>
                  {planKinds.map((k) => (
                    <option key={k} value={k}>
                      {kindEmoji[k]} {k}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-sm font-semibold">Month</span>
                <input type="month" value={rMonth} onChange={(e) => setRMonth(e.target.value)} className={`${input} mt-1`} />
              </label>
            </div>
            <div>
              <span className="text-sm font-semibold">Every</span>
              <div className="mt-1 flex flex-wrap gap-2">
                {WEEKDAYS.map((d, i) => (
                  <button key={d} type="button" onClick={() => setRDays((ds) => (ds.includes(i) ? ds.filter((x) => x !== i) : [...ds, i]))} className={chip(rDays.includes(i))}>
                    {d}
                  </button>
                ))}
              </div>
            </div>
            {isContent(rKind) && (
              <div>
                <span className="text-sm font-semibold">Platforms</span>
                <div className="mt-1 flex flex-wrap gap-2">
                  {PLATFORMS.map((p) => (
                    <button key={p} type="button" onClick={() => setRPlatforms((ps) => (ps.includes(p) ? ps.filter((x) => x !== p) : [...ps, p]))} className={chip(rPlatforms.includes(p))}>
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <label className="block max-w-[12rem]">
              <span className="text-sm font-semibold">
                Time <span className="font-normal text-text-muted">(optional)</span>
              </span>
              <input type="time" value={rTime} onChange={(e) => setRTime(e.target.value)} className={`${input} mt-1`} />
            </label>
            <button type="button" onClick={makeRepeat} disabled={!rDays.length} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white dark:bg-amber-400 dark:text-slate-900 text-sm font-semibold disabled:opacity-40">
              <Repeat className="w-4 h-4" /> Make the dates → then write titles
            </button>
          </div>
        )}

        {/* Preview */}
        {tab !== 'repeat' && candidates.length > 0 && (
          <div className="rounded-xl border border-border-base dark:border-slate-700 overflow-hidden">
            <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-text-muted bg-slate-50 dark:bg-slate-800/60">Preview</p>
            <ul className="divide-y divide-border-base dark:divide-slate-700 max-h-64 overflow-y-auto">
              {candidates.map((r, i) => (
                <li key={i} className="px-3 py-2 flex items-start gap-2 text-sm">
                  {r.problems.length ? (
                    <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-rose-600" />
                  ) : r.duplicate ? (
                    <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-slate-400" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />
                  )}
                  <div className="min-w-0">
                    {r.problems.length ? (
                      <p className="text-rose-700 dark:text-rose-300">
                        Line {i + 1}: {r.problems.join(' · ')}
                      </p>
                    ) : (
                      <p className={r.duplicate ? 'text-text-muted line-through' : ''}>
                        <b>{new Date(`${r.date}T00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</b>
                        {r.time ? ` · ${r.time}` : ''} · {kindEmoji[r.kind as PlanKind]} {r.kind} · {r.title}
                        {isContent(r.kind as PlanKind) ? <span className="text-text-muted"> · {(r.platforms.length ? r.platforms : ['Instagram']).join(', ')}</span> : null}
                        {r.duplicate ? <span className="no-underline"> (already there)</span> : null}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
        {!who && <p className="text-sm text-rose-600 font-semibold">Pick a client first.</p>}
      </div>
    </Modal>
  );
};

function emptyRow(prev?: Row): Row {
  return { date: '', kind: prev?.kind || 'Post', title: '', platforms: prev?.platforms || ['Instagram'], time: '', problems: [] };
}

function checkRow(r: Row): Row {
  const problems: string[] = [];
  if (!r.date) problems.push('Pick a date');
  if (!r.kind) problems.push('Pick a type');
  if (!r.title.trim()) problems.push('Write a title');
  return { ...r, problems };
}
