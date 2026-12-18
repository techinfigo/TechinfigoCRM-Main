
import React, { useMemo, useState } from 'react';
import { Invoice, Client, AppSettings } from '../../types';
import { InvoiceRow } from './InvoiceRow';

interface InvoiceTableProps {
  invoices: Invoice[];
  clients: Client[];
  appSettings: AppSettings;
  onEditInvoice: (invoice: Invoice) => void;
  onDeleteInvoice: (invoiceId: string) => void;
  onOpenInvoiceBillModal: (invoice: Invoice) => void;
  onOpenInvoiceDetailPanel: (invoice: Invoice) => void;
  canEdit: boolean;
  canDelete: boolean;
}

const TableHeader: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
    <th scope="col" className={`px-4 py-3.5 text-left text-xs font-semibold text-text-muted dark:text-slate-400 uppercase tracking-wider ${className || ''}`}>
        {children}
    </th>
);

// A GST invoice is one issued under the GST document type; everything else
// (Bill of Supply / No Document / internal) is treated as No-GST.
const isGstInvoice = (inv: Invoice) => inv.documentTypeUsed === 'GST Invoice' || (inv.documentTypeUsed === undefined && inv.isOfficial !== false && (inv.taxRate || 0) > 0);

export const InvoiceTable: React.FC<InvoiceTableProps> = ({ invoices, clients, appSettings, ...handlers }) => {
  const [clientId, setClientId] = useState('all');
  const [status, setStatus] = useState<'all' | 'paid' | 'unpaid' | 'overdue' | 'draft'>('all');
  const [gst, setGst] = useState<'all' | 'gst' | 'nogst'>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (clientId !== 'all' && inv.clientId !== clientId) return false;
      if (status === 'paid' && inv.status !== 'Paid') return false;
      if (status === 'overdue' && inv.status !== 'Overdue') return false;
      if (status === 'draft' && inv.status !== 'Draft') return false;
      if (status === 'unpaid' && !(inv.status === 'Sent' || inv.status === 'Overdue')) return false;
      if (gst === 'gst' && !isGstInvoice(inv)) return false;
      if (gst === 'nogst' && isGstInvoice(inv)) return false;
      if (q) {
        const name = inv.clientName || clients.find((c) => c.id === inv.clientId)?.name || '';
        if (!(`${inv.invoiceNumber} ${name}`.toLowerCase().includes(q))) return false;
      }
      return true;
    });
  }, [invoices, clients, clientId, status, gst, search]);

  const sel = 'h-9 px-2.5 rounded-lg border border-border-base dark:border-slate-600 bg-white dark:bg-slate-800 text-sm text-text-base dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-secondary-accent/40';
  const active = clientId !== 'all' || status !== 'all' || gst !== 'all' || !!search.trim();

  return (
    <div>
      {/* R3: Finance filters */}
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search number or client…" className={`${sel} min-w-[180px] flex-1`} />
        <select value={clientId} onChange={(e) => setClientId(e.target.value)} className={sel}>
          <option value="all">All clients</option>
          {[...clients].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className={sel}>
          <option value="all">Any status</option>
          <option value="paid">Paid</option>
          <option value="unpaid">Unpaid</option>
          <option value="overdue">Overdue</option>
          <option value="draft">Draft</option>
        </select>
        <select value={gst} onChange={(e) => setGst(e.target.value as typeof gst)} className={sel}>
          <option value="all">GST &amp; No-GST</option>
          <option value="gst">GST only</option>
          <option value="nogst">No-GST only</option>
        </select>
        <span className="text-xs text-text-muted ml-auto">{filtered.length} of {invoices.length}{active ? ' · filtered' : ''}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full border-separate" style={{ borderSpacing: 0 }}>
            <thead className="bg-[#f0f4f8] dark:bg-slate-800">
                <tr>
                    <TableHeader className="rounded-l-lg">Number</TableHeader>
                    <TableHeader>Client</TableHeader>
                    <TableHeader>Issue Date</TableHeader>
                    <TableHeader>Due Date</TableHeader>
                    <TableHeader>Amount</TableHeader>
                    <TableHeader>Status</TableHeader>
                    <TableHeader>Recurring</TableHeader>
                    <TableHeader className="text-right rounded-r-lg">Actions</TableHeader>
                </tr>
            </thead>
            <tbody>
                {filtered.map((invoice, index) => (
                    <InvoiceRow
                        key={invoice.id}
                        invoice={invoice}
                        client={clients.find(c => c.id === invoice.clientId)}
                        appSettings={appSettings}
                        isLast={index === filtered.length - 1}
                        {...handlers}
                    />
                ))}
                {filtered.length === 0 && (
                    <tr><td colSpan={8} className="px-4 py-10 text-center text-sm text-text-muted">No bills match these filters.</td></tr>
                )}
            </tbody>
        </table>
      </div>
    </div>
  );
};