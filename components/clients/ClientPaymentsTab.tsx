import React, { useMemo, useState } from 'react';
import { Plus, Trash2, MessageCircle, Wallet, Briefcase, FileText, Check, History, RefreshCcw, Receipt, BadgeIndianRupee, XCircle } from 'lucide-react';
import type { Client, Invoice, Payment, PaymentMethod, ServiceBillingType, BillReminder } from '../../types';
import { clientAccount, inrFull } from '../../selectors/money';
import { getDocumentType } from '../../selectors/clientBilling';
import { paymentMonthOptions } from '../modals/PaymentFormModal';

/** "2025-12" → "Dec 2025". Returns '' for empty/unknown. */
const monthLabel = (ym?: string): string => {
  if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return '';
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
};

const endOfMonthISO = () => {
  const d = new Date();
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return new Date(last.getTime() - last.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

/**
 * Client "khata": every bill and every payment in date order with a running
 * balance, plus "Add payment" that does not need an invoice (the money pays
 * the oldest unpaid bill first; anything extra is kept as advance).
 */

const METHODS: PaymentMethod[] = ['UPI', 'Cash', 'Bank Transfer', 'Cheque', 'Credit Card', 'Other'];

const todayISO = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' });
};

export const ClientPaymentsTab: React.FC<{
  client: Client;
  invoices: Invoice[];
  payments: Payment[];
  onAddPayment: (clientId: string, data: { amount: number; date: string; method: PaymentMethod; notes?: string; forMonth?: string; forService?: string }) => void;
  onDeletePayment: (paymentId: string) => void;
  onOpenInvoice?: (invoice: Invoice) => void;
  // H2/H3: start a new service (creates a "Bill to make" reminder) and act on reminders.
  onStartService?: (clientId: string, data: { serviceName: string; rate: number; billingType: ServiceBillingType; gst: boolean; startDate: string; billBy: string; advance: number; advanceMethod: PaymentMethod }) => void;
  onMakeBill?: (client: Client, reminder?: BillReminder) => void;
  onReminderDone?: (clientId: string, reminderId: string) => void;
  onStopService?: (clientId: string, serviceId: string) => void;
}> = ({ client, invoices, payments, onAddPayment, onDeletePayment, onOpenInvoice, onStartService, onMakeBill, onReminderDone, onStopService }) => {
  const acc = useMemo(() => clientAccount(client, invoices, payments), [client, invoices, payments]);

  // H5: Billing history — one newest-first record built from the append-only
  // event log (type changes, services) merged with the live ledger (bills +
  // payments). Read-only: never edited, corrections are added as new entries.
  const billingHistory = useMemo(() => {
    type Row = { at: string; tone: 'type' | 'service' | 'bill' | 'pay'; title: string; sub?: string; amount?: number; method?: string; forLabel?: string };
    const rows: Row[] = [];
    (client.billingHistory || []).forEach((e) => {
      rows.push({
        at: e.at,
        tone: e.kind === 'doc-type-changed' ? 'type' : 'service',
        title: e.kind === 'doc-type-changed' ? `Billing type: ${e.text}` : e.text,
        sub: [e.by ? `by ${e.by}` : '', e.note ? `"${e.note}"` : ''].filter(Boolean).join(' · ') || undefined,
      });
    });
    const pm = new Map(payments.map((p) => [p.id, p]));
    acc.ledger.forEach((r) => {
      if (r.kind === 'invoice') {
        rows.push({ at: r.date, tone: 'bill', title: `${r.label} · ${inrFull(r.billed)}`, sub: undefined });
      } else {
        const p = r.paymentId ? pm.get(r.paymentId) : undefined;
        const tag = [p?.forService, monthLabel(p?.forMonth)].filter(Boolean).join(' · ');
        rows.push({ at: r.date, tone: 'pay', title: `Payment · ${inrFull(r.received)}`, sub: [r.method, tag, r.label !== 'Payment' ? r.label : ''].filter(Boolean).join(' · ') || undefined, amount: r.received, method: r.method, forLabel: tag || (r.label !== 'Payment' ? r.label : undefined) });
      }
    });
    return rows.sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  }, [client.billingHistory, acc.ledger, payments]);

  const services = (client.agreedServices || []);
  const todayK = todayISO();
  const defaultMethod: PaymentMethod = (['UPI', 'Cash', 'Bank Transfer', 'Cheque'] as PaymentMethod[]).includes(client.paymentMode as PaymentMethod)
    ? (client.paymentMode as PaymentMethod)
    : 'UPI';
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [method, setMethod] = useState<PaymentMethod>(defaultMethod);
  const [notes, setNotes] = useState('');
  const [forService, setForService] = useState('');
  const [forMonth, setForMonth] = useState('');
  const [error, setError] = useState<string | null>(null);

  const monthOptions = paymentMonthOptions();
  const serviceOptions = Array.from(new Set((client.agreedServices || []).map((s) => s.name).filter(Boolean)));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(amount);
    if (!n || n <= 0) return setError('Enter the amount received.');
    if (!date) return setError('Pick the date.');
    onAddPayment(client.id, { amount: n, date, method, notes: notes.trim() || undefined, forMonth: forMonth || undefined, forService: forService.trim() || undefined });
    setAmount('');
    setNotes('');
    setDate(todayISO());
    setForService('');
    setForMonth('');
    setError(null);
    setOpen(false);
  };

  // H2: "Start a new service" — adds the service + an advance + a "Bill to make" reminder.
  const [svcOpen, setSvcOpen] = useState(false);
  const [svcName, setSvcName] = useState('');
  const [svcRate, setSvcRate] = useState('');
  const [svcType, setSvcType] = useState<ServiceBillingType>('Monthly');
  const [svcGst, setSvcGst] = useState(getDocumentType(client) === 'GST Invoice');
  const [svcStart, setSvcStart] = useState(todayISO());
  const [svcBillBy, setSvcBillBy] = useState(endOfMonthISO());
  const [svcAdvance, setSvcAdvance] = useState('');
  const [svcError, setSvcError] = useState<string | null>(null);

  const submitService = (e: React.FormEvent) => {
    e.preventDefault();
    const rate = Number(svcRate);
    if (!svcName.trim()) return setSvcError('Enter the service name.');
    if (!rate || rate <= 0) return setSvcError('Enter the monthly / one-time rate.');
    onStartService?.(client.id, { serviceName: svcName.trim(), rate, billingType: svcType, gst: svcGst, startDate: svcStart, billBy: svcBillBy, advance: Number(svcAdvance) || 0, advanceMethod: method });
    setSvcName(''); setSvcRate(''); setSvcAdvance(''); setSvcType('Monthly'); setSvcStart(todayISO()); setSvcBillBy(endOfMonthISO()); setSvcError(null); setSvcOpen(false);
  };

  const openReminders = (client.billReminders || []).filter((r) => r.status === 'open').sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));
  const todayKey = todayISO();

  const invoiceById = new Map(invoices.map((i) => [i.id, i]));
  const payById = new Map(payments.map((p) => [p.id, p]));
  // "Social Media · Dec 2025" style tag for a payment, or '' if nothing set.
  const forTag = (p?: Payment): string => {
    if (!p) return '';
    return [p.forService, monthLabel(p.forMonth)].filter(Boolean).join(' · ');
  };
  const phone = (client.phone || '').replace(/\D/g, '');
  const wa = phone.length === 10 ? `91${phone}` : phone;
  const statement = [
    `Hi ${client.name}, your account with Techinfigo:`,
    ...acc.invoices.map((b) => `• ${b.invoice.invoiceNumber}: ${inrFull(b.total)} (${b.isPaid ? 'paid' : `${inrFull(b.due)} due`})`),
    `Total billed: ${inrFull(acc.billed)}`,
    `Received: ${inrFull(acc.received)}`,
    acc.due > 0.5 ? `Balance due: ${inrFull(acc.due)}` : acc.credit > 0.5 ? `Advance with us: ${inrFull(acc.credit)}` : 'All settled. Thank you!',
  ].join('\n');

  const input =
    'w-full h-10 px-3 rounded-lg border border-border-base dark:border-slate-600 bg-white dark:bg-slate-800 text-sm text-text-base dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-secondary-accent/50';

  return (
    <div className="space-y-5">
      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-border-base dark:border-slate-700 bg-white dark:bg-slate-800/60 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">Total billed</p>
          <p className="text-2xl font-bold text-text-heading dark:text-white mt-1">{inrFull(acc.billed)}</p>
          <p className="text-xs text-text-muted mt-1">{acc.invoices.length} invoice(s), drafts not counted</p>
        </div>
        <div className="rounded-xl border border-border-base dark:border-slate-700 bg-white dark:bg-slate-800/60 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">Received</p>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{inrFull(acc.received)}</p>
          <p className="text-xs text-text-muted mt-1">Advances and payments</p>
        </div>
        <div
          className={`rounded-xl border p-4 ${
            acc.due > 0.5
              ? 'border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30'
              : 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30'
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">{acc.due > 0.5 ? 'Balance due' : acc.credit > 0.5 ? 'Advance with you' : 'Balance'}</p>
          <p className={`text-2xl font-bold mt-1 ${acc.due > 0.5 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
            {acc.due > 0.5 ? inrFull(acc.due) : acc.credit > 0.5 ? inrFull(acc.credit) : 'Settled'}
          </p>
          <p className="text-xs text-text-muted mt-1">{acc.due > 0.5 ? 'Still to collect' : acc.credit > 0.5 ? 'Will be used on the next bill' : 'Nothing pending'}</p>
        </div>
      </div>

      {/* H3: Bills to make for this client */}
      {openReminders.length > 0 && (
        <div className="rounded-xl border-2 border-amber-300/60 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800/50 p-4">
          <p className="text-xs font-extrabold uppercase tracking-wide text-amber-700 dark:text-amber-300 mb-2">Bills to make · {openReminders.length}</p>
          <div className="space-y-2">
            {openReminders.map((r) => {
              const overdue = (r.dueDate || '').slice(0, 10) < todayKey;
              return (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white dark:bg-slate-800/60 border border-amber-200/70 dark:border-amber-900/50 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-text-heading dark:text-white truncate">{r.serviceName} · {inrFull(r.amount)}{r.billingType === 'One-Time' ? '' : ` / ${r.billingType.toLowerCase()}`}</p>
                    <p className="text-[11px] text-text-muted">
                      {r.gst ? 'GST bill' : 'No GST'}
                      {r.advanceReceived ? ` · advance ${inrFull(r.advanceReceived)}` : ''}
                      {` · bill by ${fmtDate(r.dueDate)}`}
                      {overdue ? <span className="text-rose-600 font-bold"> · overdue</span> : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button type="button" onClick={() => onMakeBill?.(client, r)} className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-lg bg-secondary-accent text-secondary-accent-text"><FileText className="w-3.5 h-3.5" /> Make bill</button>
                    <button type="button" onClick={() => onReminderDone?.(client.id, r.id)} title="Mark as billed / dismiss" className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-border-base dark:border-slate-600 text-text-muted"><Check className="w-3.5 h-3.5" /> Done</button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap gap-2">
        {onMakeBill && (
          <button
            type="button"
            onClick={() => onMakeBill(client)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-secondary-accent text-secondary-accent-text text-sm font-semibold hover:opacity-90"
          >
            <FileText className="w-4 h-4" /> Make bill
          </button>
        )}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-border-base dark:border-slate-600 text-sm font-semibold text-text-base dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <Plus className="w-4 h-4" /> Add payment
        </button>
        {onStartService && (
          <button type="button" onClick={() => setSvcOpen((o) => !o)} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-border-base dark:border-slate-600 text-sm font-semibold text-text-base dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800">
            <Briefcase className="w-4 h-4" /> Start new service
          </button>
        )}
        {wa && (
          <a
            href={`https://wa.me/${wa}?text=${encodeURIComponent(statement)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-border-base dark:border-slate-600 text-sm font-semibold text-text-base dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <MessageCircle className="w-4 h-4" /> Send statement on WhatsApp
          </a>
        )}
      </div>

      {open && (
        <form onSubmit={submit} className="rounded-xl border border-border-base dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-4 space-y-3">
          <p className="text-sm font-semibold text-text-heading dark:text-white">Money received from {client.companyName || client.name}</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1 text-xs font-semibold text-text-muted">
              Amount (₹) *
              <input className={input} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 8000" autoFocus />
            </label>
            <label className="space-y-1 text-xs font-semibold text-text-muted">
              Date *
              <input className={input} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
            <label className="space-y-1 text-xs font-semibold text-text-muted">
              Method
              <select className={input} value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
                {METHODS.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs font-semibold text-text-muted">
              For project / service <span className="font-normal text-text-muted/70">(optional)</span>
              <input className={input} value={forService} onChange={(e) => setForService(e.target.value)} list="pay-service-opts" placeholder="e.g. Meta Ads, GMB SEO, Website" />
              <datalist id="pay-service-opts">{serviceOptions.map((s) => <option key={s} value={s} />)}</datalist>
            </label>
            <label className="space-y-1 text-xs font-semibold text-text-muted">
              Which month's cycle <span className="font-normal text-text-muted/70">(optional)</span>
              <select className={input} value={forMonth} onChange={(e) => setForMonth(e.target.value)}>
                <option value="">— Not set —</option>
                {monthOptions.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            </label>
          </div>
          <label className="block space-y-1 text-xs font-semibold text-text-muted">
            Note (optional)
            <input className={input} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. 2nd part for website, UTR 4521…" />
          </label>
          <p className="text-xs text-text-muted">It pays the oldest unpaid bill first. Anything extra is kept as advance for the next bill.</p>
          {error && <p className="text-xs text-rose-600">{error}</p>}
          <div className="flex gap-2">
            <button type="submit" className="px-4 py-2 rounded-lg bg-secondary-accent text-secondary-accent-text text-sm font-semibold">
              Save payment
            </button>
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 rounded-lg border border-border-base dark:border-slate-600 text-sm">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* H2: Start a new service */}
      {svcOpen && onStartService && (
        <form onSubmit={submitService} className="rounded-xl border border-border-base dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-4 space-y-3">
          <p className="text-sm font-semibold text-text-heading dark:text-white">Start a new service for {client.companyName || client.name}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs font-semibold text-text-muted sm:col-span-2">
              Service *
              <input className={input} value={svcName} onChange={(e) => setSvcName(e.target.value)} placeholder="e.g. Social media ads" list="agreed-services" autoFocus />
              <datalist id="agreed-services">{(client.agreedServices || []).map((s) => <option key={s.id} value={s.name} />)}</datalist>
            </label>
            <label className="space-y-1 text-xs font-semibold text-text-muted">
              Rate (₹) *
              <input className={input} inputMode="decimal" value={svcRate} onChange={(e) => setSvcRate(e.target.value)} placeholder="e.g. 15000" />
            </label>
            <label className="space-y-1 text-xs font-semibold text-text-muted">
              Billing
              <select className={input} value={svcType} onChange={(e) => setSvcType(e.target.value as ServiceBillingType)}>
                <option value="One-Time">One-time</option>
                <option value="Monthly">Monthly</option>
              </select>
            </label>
            <label className="space-y-1 text-xs font-semibold text-text-muted">
              Bill type
              <select className={input} value={svcGst ? 'gst' : 'nogst'} onChange={(e) => setSvcGst(e.target.value === 'gst')}>
                <option value="gst">GST bill (18%)</option>
                <option value="nogst">No GST</option>
              </select>
            </label>
            <label className="space-y-1 text-xs font-semibold text-text-muted">
              Start date
              <input className={input} type="date" value={svcStart} onChange={(e) => setSvcStart(e.target.value)} />
            </label>
            <label className="space-y-1 text-xs font-semibold text-text-muted">
              Advance received now (₹)
              <input className={input} inputMode="decimal" value={svcAdvance} onChange={(e) => setSvcAdvance(e.target.value)} placeholder="optional, e.g. 5000" />
            </label>
            <label className="space-y-1 text-xs font-semibold text-text-muted">
              Bill to be made by
              <input className={input} type="date" value={svcBillBy} onChange={(e) => setSvcBillBy(e.target.value)} />
            </label>
          </div>
          <p className="text-xs text-text-muted">This adds the service, keeps any advance as credit, and creates a &quot;Bill to make&quot; reminder. It does not make the bill itself.</p>
          {svcError && <p className="text-xs text-rose-600">{svcError}</p>}
          <div className="flex gap-2">
            <button type="submit" className="px-4 py-2 rounded-lg bg-secondary-accent text-secondary-accent-text text-sm font-semibold">Start service</button>
            <button type="button" onClick={() => setSvcOpen(false)} className="px-4 py-2 rounded-lg border border-border-base dark:border-slate-600 text-sm">Cancel</button>
          </div>
        </form>
      )}

      {/* Ledger */}
      {acc.ledger.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-base dark:border-slate-700 p-8 text-center text-sm text-text-muted">
          <Wallet className="w-8 h-8 mx-auto mb-2 opacity-50" />
          No bills or payments yet. Sent invoices and money received will show here.
        </div>
      ) : (
        <div className="rounded-xl border border-border-base dark:border-slate-700 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase tracking-wider text-text-muted">
              <tr>
                <th className="text-left px-3 py-2.5 font-semibold">Date</th>
                <th className="text-left px-3 py-2.5 font-semibold">What</th>
                <th className="text-right px-3 py-2.5 font-semibold hidden sm:table-cell">Billed</th>
                <th className="text-right px-3 py-2.5 font-semibold hidden sm:table-cell">Received</th>
                <th className="text-right px-3 py-2.5 font-semibold">Balance</th>
                <th className="w-8" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border-base dark:divide-slate-700">
              {acc.ledger.map((r, i) => {
                const inv = r.invoiceId ? invoiceById.get(r.invoiceId) : undefined;
                return (
                  <tr key={i} className="bg-white dark:bg-slate-900/30">
                    <td className="px-3 py-2.5 whitespace-nowrap text-text-muted">{fmtDate(r.date)}</td>
                    <td className="px-3 py-2.5">
                      {inv && onOpenInvoice ? (
                        <button type="button" onClick={() => onOpenInvoice(inv)} className="font-semibold text-text-heading dark:text-white hover:underline text-left">
                          {r.label}
                        </button>
                      ) : (
                        <span className={`font-semibold ${r.kind === 'invoice' ? 'text-text-heading dark:text-white' : 'text-emerald-700 dark:text-emerald-400'}`}>{r.label}</span>
                      )}
                      {r.method && r.kind !== 'invoice' && <span className="ml-2 text-xs text-text-muted">{r.method}</span>}
                      {r.kind !== 'invoice' && r.paymentId && forTag(payById.get(r.paymentId)) && (
                        <span className="ml-2 inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full bg-secondary-accent/15 text-secondary-accent-text dark:text-secondary-accent border border-secondary-accent/30">
                          {forTag(payById.get(r.paymentId))}
                        </span>
                      )}
                      {/* Phones: amounts under the label */}
                      <span className="sm:hidden block text-xs mt-0.5">
                        {r.billed > 0 ? <span className="text-text-base dark:text-slate-200">Billed {inrFull(r.billed)}</span> : <span className="text-emerald-600">Received {inrFull(r.received)}</span>}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right hidden sm:table-cell">{r.billed > 0 ? inrFull(r.billed) : ''}</td>
                    <td className="px-3 py-2.5 text-right hidden sm:table-cell text-emerald-600 dark:text-emerald-400">{r.received > 0 ? inrFull(r.received) : ''}</td>
                    <td className={`px-3 py-2.5 text-right font-semibold whitespace-nowrap ${r.balance > 0.5 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                      {r.balance < -0.5 ? `${inrFull(-r.balance)} adv` : inrFull(Math.max(0, r.balance))}
                    </td>
                    <td className="px-1 text-right">
                      {r.paymentId && (
                        <button
                          type="button"
                          title="Delete this payment"
                          aria-label="Delete this payment"
                          onClick={() => {
                            if (window.confirm('Delete this payment? The balance will go back up.')) onDeletePayment(r.paymentId!);
                          }}
                          className="p-1.5 rounded text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* H5: Services (with Stop) */}
      {services.length > 0 && (
        <div className="rounded-xl border border-border-base dark:border-slate-700 bg-white dark:bg-slate-800/60 p-4">
          <p className="text-xs font-extrabold uppercase tracking-wide text-text-muted mb-3 flex items-center gap-1.5"><Briefcase className="w-3.5 h-3.5" /> Services</p>
          <div className="space-y-2">
            {services.map((s) => {
              const stopped = !!s.endDate;
              return (
                <div key={s.id} className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2.5 ${stopped ? 'border-border-base dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 opacity-70' : 'border-border-base dark:border-slate-700'}`}>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-text-heading dark:text-white truncate">
                      {s.name} · {inrFull(s.cost)}{s.billingType === 'One-Time' ? '' : ` / ${s.billingType.toLowerCase()}`}
                      {stopped && <span className="ml-2 text-[11px] font-semibold text-slate-500">stopped {fmtDate(s.endDate!)}</span>}
                    </p>
                    <p className="text-[11px] text-text-muted">{s.startDate ? `started ${fmtDate(s.startDate)}` : ''}</p>
                  </div>
                  {!stopped && onStopService && (
                    <button type="button" onClick={() => { if (window.confirm(`Stop "${s.name}"? No new monthly bill reminders will be created for it. Past bills stay unchanged.`)) onStopService(client.id, s.id); }} className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-border-base dark:border-slate-600 text-text-muted hover:text-rose-600">
                      <XCircle className="w-3.5 h-3.5" /> Stop
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* H5: Billing history — read-only record, newest first */}
      {billingHistory.length > 0 && (
        <div className="rounded-xl border border-border-base dark:border-slate-700 bg-white dark:bg-slate-800/60 p-4">
          <div className="flex items-center justify-between gap-2 mb-1">
            <p className="text-xs font-extrabold uppercase tracking-wide text-text-muted flex items-center gap-1.5"><History className="w-3.5 h-3.5" /> Billing history</p>
            <button
              type="button"
              onClick={() => {
                const text = [`Billing history — ${client.name}`, ...billingHistory.map(r => `${fmtDate(r.at)} — ${r.title}${r.sub ? ` (${r.sub})` : ''}`)].join('\n');
                try { void navigator.clipboard?.writeText(text); } catch { /* clipboard not available */ }
              }}
              title="Copy the full billing history for your records"
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-border-base dark:border-slate-600 text-text-muted"
            >
              <FileText className="w-3.5 h-3.5" /> Copy history
            </button>
          </div>
          <p className="text-[11px] text-text-muted mb-3">A record of how this client was billed over time. Never edited — corrections are added as new entries.</p>
          <ol className="space-y-0">
            {billingHistory.map((r, i) => {
              const icon = r.tone === 'type' ? <RefreshCcw className="w-3.5 h-3.5" /> : r.tone === 'service' ? <Briefcase className="w-3.5 h-3.5" /> : r.tone === 'bill' ? <Receipt className="w-3.5 h-3.5" /> : <BadgeIndianRupee className="w-3.5 h-3.5" />;
              const dot = r.tone === 'type' ? 'text-amber-600 bg-amber-100 dark:bg-amber-900/40' : r.tone === 'service' ? 'text-sky-600 bg-sky-100 dark:bg-sky-900/40' : r.tone === 'bill' ? 'text-indigo-600 bg-indigo-100 dark:bg-indigo-900/40' : 'text-emerald-600 bg-emerald-100 dark:bg-emerald-900/40';
              return (
                <li key={i} className="flex gap-3 pb-3 last:pb-0">
                  <div className="flex flex-col items-center">
                    <span className={`shrink-0 w-7 h-7 rounded-full grid place-items-center ${dot}`}>{icon}</span>
                    {i < billingHistory.length - 1 && <span className="w-px flex-1 bg-border-base dark:bg-slate-700 mt-1" />}
                  </div>
                  <div className="min-w-0 pt-0.5 flex-1">
                    <p className="text-sm font-semibold text-text-heading dark:text-white">{r.title}</p>
                    <p className="text-[11px] text-text-muted">{fmtDate(r.at)}{r.sub ? ` · ${r.sub}` : ''}</p>
                  </div>
                  {r.tone === 'pay' && r.amount != null && wa && (
                    <a
                      href={`https://wa.me/${wa}?text=${encodeURIComponent([
                        `Payment Receipt — Techinfigo`,
                        `Client: ${client.name}`,
                        `Date: ${fmtDate(r.at)}`,
                        `Received: ${inrFull(r.amount)}${r.method ? ` (${r.method})` : ''}`,
                        r.forLabel ? `For: ${r.forLabel}` : '',
                        acc.due > 0.5 ? `Balance due: ${inrFull(acc.due)}` : `Balance: Settled`,
                        `Thank you!`,
                      ].filter(Boolean).join('\n'))}`}
                      target="_blank" rel="noopener noreferrer"
                      title="Send a receipt for this payment on WhatsApp"
                      className="shrink-0 self-center inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-border-base dark:border-slate-600 text-emerald-700 dark:text-emerald-400"
                    >
                      <Receipt className="w-3.5 h-3.5" /> Receipt
                    </a>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </div>
  );
};
