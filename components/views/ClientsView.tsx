
import { clientAccount } from '../../selectors/money';
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Client, FeatureKey, PermissionAction, MarketingAuditRequest, ProjectsDrawerConfig, Invoice, Payment, Project, paymentModes, clientDocumentTypes, Opportunity } from '../../types';
import { Button } from '../common/Button';
import { Card } from '../common/Card';
import { Input } from '../common/Input';
import { DateRangePicker, DateRange } from '../common/DateRangePicker';
import { isDateInRange } from '@/utils';
import { Checkbox } from '../common/Checkbox';
import { Search, SlidersHorizontal, ChevronDown, RefreshCw, FolderKanban } from 'lucide-react';
import { usePagination } from '../../hooks/usePagination';
import { Pagination } from '../common/Pagination';
import { safeFormatDate } from '@/utils';
import { computeClientHealth } from '../../selectors/clientHealthSelectors';
import { getDocumentType, isInvoiceRequired, documentTypeStyle, paymentModeStyle } from '../../selectors/clientBilling';

const PlusIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
        <path d="M10.75 4.75a.75.75 0 00-1.5 0v4.5h-4.5a.75.75 0 000 1.5h4.5v4.5a.75.75 0 001.5 0v-4.5h4.5a.75.75 0 000-1.5h-4.5v-4.5z" />
    </svg>
)
const EditIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
        <path d="M5.433 13.917l1.262-3.155A4 4 0 017.58 9.42l6.92-6.918a2.121 2.121 0 013 3l-6.92 6.918c-.383.383-.84.685-1.343.886l-3.154 1.262a.5.5 0 01-.65-.65z" />
        <path d="M3.5 5.75c0-.69.56-1.25 1.25-1.25H10A.75.75 0 0010 3H4.75A2.75 2.75 0 002 5.75v9.5A2.75 2.75 0 004.75 18h9.5A2.75 2.75 0 0017 15.25V10a.75.75 0 00-1.5 0v5.25c0 .69-.56 1.25-1.25 1.25h-9.5c-.69 0-1.25-.56-1.25-1.25v-9.5z" />
    </svg>
)
const TrashIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
        <path fillRule="evenodd" d="M8.75 1A2.75 2.75 0 006 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 10.23 1.482l.149-.022.841 10.518A2.75 2.75 0 007.596 19h4.807a2.75 2.75 0 002.742-2.53l.841-10.52.149.023a.75.75 0 00.23-1.482A41.03 41.03 0 0014 4.193V3.75A2.75 2.75 0 0011.25 1h-2.5zM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25-.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4zM8.58 7.72a.75.75 0 00-1.5.06l.3 7.5a.75.75 0 101.5-.06l-.3-7.5zm4.34.06a.75.75 0 10-1.5-.06l-.3 7.5a.75.75 0 101.5.06l.3-7.5z" clipRule="evenodd" />
    </svg>
)
const UserCircleIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-10 h-10 text-slate-400 dark:text-slate-500">
        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-5.5-2.5a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zM10 12.5a5.99 5.99 0 00-4.793 2.39A6.483 6.483 0 0010 16.5a6.483 6.483 0 004.793-2.11A5.99 5.99 0 0010 12z" clipRule="evenodd" />
    </svg>
)


interface ClientsViewProps {
  clients: Client[];
  invoices: Invoice[];
  payments?: Payment[];
  /** Upsell opportunities (shown as a badge on the client). */
  opportunities?: Opportunity[];
  projects: Project[];
  marketingAudits: MarketingAuditRequest[];
  onViewAuditDetail: (audit: MarketingAuditRequest) => void;
  onAddClient: () => void;
  /** Adds Techinfigo as an own-brand client (or marks the existing Techinfigo client). */
  onSetupOwnBrand?: () => void;
  onEditClient: (client: Client) => void;
  onDeleteClient: (clientId: string) => void;
  hasPermission: (featureKey: FeatureKey, action: PermissionAction) => boolean;
  onSelectClientForDetail: (client: Client) => void;
  onOpenProjectsDrawer: (config?: ProjectsDrawerConfig) => void;
}

/**
 * A client is "active" if at least one agreed service is still running (no
 * endDate). If none is running, `since` is when the last one stopped (so we can
 * show how long they've been non-active). No services at all → non-active, no date.
 */
const clientActivity = (client: Client): { active: boolean; since?: string } => {
  const svcs = client.agreedServices || [];
  if (svcs.some(s => !s.endDate)) return { active: true };
  const ends = svcs.map(s => s.endDate).filter(Boolean).sort() as string[];
  return { active: false, since: ends.length ? ends[ends.length - 1] : undefined };
};

/** "20 days" / "3 months" / "1y 2m" since the given date. */
const sinceLabel = (iso?: string): string => {
  if (!iso) return '';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const days = Math.max(0, Math.floor((Date.now() - then) / 86400000));
  if (days < 1) return 'today';
  if (days < 30) return `${days} day${days > 1 ? 's' : ''}`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} month${months > 1 ? 's' : ''}`;
  const years = Math.floor(months / 12);
  const remM = months % 12;
  return remM ? `${years}y ${remM}m` : `${years} year${years > 1 ? 's' : ''}`;
};

const getHealthBadgeClasses = (status: 'Healthy' | 'At Risk') =>
  status === 'At Risk'
    ? 'bg-status-negative/10 text-status-negative'
    : 'bg-status-info/10 text-status-info';

export const ClientsView: React.FC<ClientsViewProps> = ({ clients, invoices, payments = [], opportunities = [], projects, marketingAudits, onViewAuditDetail, onAddClient, onSetupOwnBrand, onEditClient, onDeleteClient, hasPermission, onSelectClientForDetail, onOpenProjectsDrawer }) => {
  const canCreateClients = hasPermission('clients', 'canCreate');
  const canEditClients = hasPermission('clients', 'canEdit');
  const canDeleteClients = hasPermission('clients', 'canDelete');
  const canViewAuditDetails = hasPermission('auditDetail', 'canView');
  const canViewProjects = hasPermission('projects', 'canView');

  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('dateAdded-desc');
  const [dateRange, setDateRange] = useState<DateRange | null>(null);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [industryFilters, setIndustryFilters] = useState<Set<string>>(new Set());
  const [tagFilters, setTagFilters] = useState<Set<string>>(new Set());
  const [paymentModeFilters, setPaymentModeFilters] = useState<Set<string>>(new Set());
  const [documentTypeFilters, setDocumentTypeFilters] = useState<Set<string>>(new Set());
  const [invoiceRequiredFilter, setInvoiceRequiredFilter] = useState<'all' | 'yes' | 'no'>('all');
  const [billsToMakeOnly, setBillsToMakeOnly] = useState(false); // H-b2: show only clients with a bill still to make
  const [activeFilter, setActiveFilter] = useState<'active' | 'all' | 'inactive'>('active'); // default: show only active clients
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  const [isSortDropdownOpen, setIsSortDropdownOpen] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement>(null);
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const filterPanelRef = useRef<HTMLDivElement>(null);
  const [filterPanelStyle, setFilterPanelStyle] = useState<React.CSSProperties>({});
  const [portalRoot, setPortalRoot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    // Set portal root after mount to ensure document.body is available.
    setPortalRoot(document.body);
  }, []);

  const sortOptions: { [key: string]: string } = {
    'dateAdded-desc': 'Latest First',
    'name-asc': 'Name A-Z',
    'companyName-asc': 'Company A-Z',
  };

  // Balance per client from the khata: positive = owes, negative = advance with us
  // against those invoices - any advance on file. Positive = client still owes.
  const balanceForClient = (clientId: string): number => {
    const c = clients.find(cl => cl.id === clientId);
    if (!c) return 0;
    // Same khata as the client's Payments tab: drafts/cancelled ignored,
    // discounts and GST included, advances and part payments counted once.
    const acc = clientAccount(c, invoices, payments);
    return acc.due > 0.5 ? acc.due : acc.credit > 0.5 ? -acc.credit : 0;
  };
  const inrFmt = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);

  const allIndustries = useMemo(() => Array.from(new Set(clients.map(c => c.industry).filter(Boolean))), [clients]);
  const allTags = useMemo(() => Array.from(new Set(clients.flatMap(c => c.tags || []))), [clients]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (isFilterOpen && filterPanelRef.current && !filterPanelRef.current.contains(event.target as Node) && filterButtonRef.current && !filterButtonRef.current.contains(event.target as Node)) {
        setIsFilterOpen(false);
      }
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(event.target as Node)) {
        setIsSortDropdownOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleClickOutside);
    return () => document.removeEventListener('pointerdown', handleClickOutside);
  }, [isFilterOpen]);
  
  useEffect(() => {
    if (isFilterOpen) {
        const calculatePosition = () => {
            if (filterButtonRef.current && filterPanelRef.current) {
                const buttonRect = filterButtonRef.current.getBoundingClientRect();
                const panelRect = filterPanelRef.current.getBoundingClientRect();
                const PADDING = 8;
                
                let top = buttonRect.bottom + PADDING;
                if (top + panelRect.height > window.innerHeight && buttonRect.top > panelRect.height + PADDING) {
                    top = buttonRect.top - panelRect.height - PADDING;
                }
                
                let left = buttonRect.right - panelRect.width;
                if (left < PADDING) { left = PADDING; }
                
                setFilterPanelStyle({
                    position: 'fixed',
                    top: `${top}px`,
                    left: `${left}px`,
                    zIndex: 50,
                });
            }
        };

        const timer = setTimeout(calculatePosition, 0);
        window.addEventListener('scroll', calculatePosition, true);
        window.addEventListener('resize', calculatePosition);

        return () => {
            clearTimeout(timer);
            window.removeEventListener('scroll', calculatePosition, true);
            window.removeEventListener('resize', calculatePosition);
        };
    }
  }, [isFilterOpen]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
        setIsRefreshing(false);
    }, 1500);
  };

  const filteredAndSortedClients = useMemo(() => {
    let filtered = clients.filter(client => {
        const lowerSearch = searchTerm.toLowerCase();
        const searchMatch = !searchTerm || (
            client.name.toLowerCase().includes(lowerSearch) ||
            (client.companyName || '').toLowerCase().includes(lowerSearch) ||
            client.email.toLowerCase().includes(lowerSearch)
        );

        const dateMatch = isDateInRange(client.dateAdded, dateRange);
        
        const industryMatch = industryFilters.size === 0 || (client.industry && industryFilters.has(client.industry));
        const tagMatch = tagFilters.size === 0 || (client.tags && client.tags.some(tag => tagFilters.has(tag)));
        const paymentModeMatch = paymentModeFilters.size === 0 || (client.paymentMode && paymentModeFilters.has(client.paymentMode));
        const documentTypeMatch = documentTypeFilters.size === 0 || documentTypeFilters.has(getDocumentType(client));
        const invoiceRequiredMatch = invoiceRequiredFilter === 'all' || (invoiceRequiredFilter === 'yes' ? isInvoiceRequired(client) : !isInvoiceRequired(client));
        const billMatch = !billsToMakeOnly || (client.billReminders || []).some(r => r.status === 'open');
        const activeMatch = client.isInternal || activeFilter === 'all' || (activeFilter === 'active' ? clientActivity(client).active : !clientActivity(client).active);

        return searchMatch && dateMatch && industryMatch && tagMatch && paymentModeMatch && documentTypeMatch && invoiceRequiredMatch && billMatch && activeMatch;
    });

    const [key, direction] = sortBy.split('-');
    return filtered.sort((a, b) => {
        let valA: any, valB: any;
        switch(key) {
            case 'name': valA = a.name.toLowerCase(); valB = b.name.toLowerCase(); break;
            case 'companyName': valA = (a.companyName || '').toLowerCase(); valB = (b.companyName || '').toLowerCase(); break;
            case 'dateAdded': valA = new Date(a.dateAdded).getTime(); valB = new Date(b.dateAdded).getTime(); break;
            default: return 0;
        }

        if (valA < valB) return direction === 'asc' ? -1 : 1;
        if (valA > valB) return direction === 'asc' ? 1 : -1;
        return 0;
    });
  }, [clients, searchTerm, dateRange, industryFilters, tagFilters, paymentModeFilters, documentTypeFilters, invoiceRequiredFilter, billsToMakeOnly, activeFilter, sortBy]);

  const { paginatedData, ...paginationProps } = usePagination({ data: filteredAndSortedClients, initialEntriesPerPage: 10 });


  const toggleFilter = (setter: React.Dispatch<React.SetStateAction<Set<any>>>, value: any) => {
    setter(prev => {
        const next = new Set(prev);
        if (next.has(value)) next.delete(value);
        else next.add(value);
        return next;
    });
  };

  const clearFilters = () => {
    setIndustryFilters(new Set());
    setTagFilters(new Set());
    setPaymentModeFilters(new Set());
    setDocumentTypeFilters(new Set());
    setInvoiceRequiredFilter('all');
    setBillsToMakeOnly(false);
  };

  const renderFilterPanel = () => (
    <div ref={filterPanelRef} style={filterPanelStyle} className="w-72 bg-white dark:bg-zinc-900 rounded-xl shadow-2xl border border-gray-100 dark:border-zinc-800 p-4 space-y-4 animate-in fade-in zoom-in-95 duration-200 ring-1 ring-black/5 z-[9999] max-h-[80vh] overflow-y-auto">
        <div className="flex justify-between items-center"><h4 className="font-semibold text-gray-900 dark:text-white">Filters</h4><Button variant="ghost" size="xs" onClick={clearFilters}>Clear All</Button></div>
        <div><p className="text-xs font-semibold mb-1 text-gray-500 dark:text-gray-400 uppercase">Industry</p><div className="space-y-1 max-h-32 overflow-y-auto">{allIndustries.map(s => <Checkbox key={s} label={s} checked={industryFilters.has(s)} onChange={() => toggleFilter(setIndustryFilters, s)}/>)}</div></div>
        <div><p className="text-xs font-semibold mb-1 text-gray-500 dark:text-gray-400 uppercase">Tags</p><div className="space-y-1 max-h-32 overflow-y-auto">{allTags.map(s => <Checkbox key={s} label={s} checked={tagFilters.has(s)} onChange={() => toggleFilter(setTagFilters, s)}/>)}</div></div>
        <div><p className="text-xs font-semibold mb-1 text-gray-500 dark:text-gray-400 uppercase">Payment Mode</p><div className="space-y-1 max-h-32 overflow-y-auto">{paymentModes.map(s => <Checkbox key={s} label={s} checked={paymentModeFilters.has(s)} onChange={() => toggleFilter(setPaymentModeFilters, s)}/>)}</div></div>
        <div><p className="text-xs font-semibold mb-1 text-gray-500 dark:text-gray-400 uppercase">Document Type</p><div className="space-y-1 max-h-32 overflow-y-auto">{clientDocumentTypes.map(s => <Checkbox key={s} label={s} checked={documentTypeFilters.has(s)} onChange={() => toggleFilter(setDocumentTypeFilters, s)}/>)}</div></div>
        <div>
            <p className="text-xs font-semibold mb-1 text-gray-500 dark:text-gray-400 uppercase">Invoice Required</p>
            <div className="space-y-1">
                {(['all', 'yes', 'no'] as const).map(opt => (
                    <label key={opt} className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                        <input
                            type="radio"
                            name="invoiceRequiredFilter"
                            checked={invoiceRequiredFilter === opt}
                            onChange={() => setInvoiceRequiredFilter(opt)}
                            className="form-radio h-4 w-4 text-premium-accent border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:ring-premium-accent"
                        />
                        {opt === 'all' ? 'All' : opt === 'yes' ? 'Yes' : 'No'}
                    </label>
                ))}
            </div>
        </div>
        <div>
            <p className="text-xs font-semibold mb-1 text-gray-500 dark:text-gray-400 uppercase">Billing</p>
            <Checkbox label="Only clients with a bill to make" checked={billsToMakeOnly} onChange={() => setBillsToMakeOnly(v => !v)} />
        </div>
    </div>
  );

  return (
    <Card 
      title="Manage Clients"
      noPadding
      actions={
        <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-2">
                <div className="w-full md:w-64">
                    <Input
                    type="search"
                    placeholder="Search by name, company, email..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    leftIcon={<Search className="w-4 h-4" />}
                    containerClassName="w-full"
                    />
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center rounded-lg border border-border-base dark:border-border-muted overflow-hidden text-sm h-9">
                        {([['active', 'Active'], ['all', 'All'], ['inactive', 'Non-active']] as const).map(([v, l]) => (
                            <button
                                key={v}
                                type="button"
                                onClick={() => setActiveFilter(v)}
                                className={`px-3 h-full font-medium transition-colors ${activeFilter === v ? 'bg-secondary-accent text-secondary-accent-text' : 'bg-bg-muted text-text-base hover:bg-secondary-accent/10'}`}
                            >
                                {l}
                            </button>
                        ))}
                    </div>
                    <div className="relative" ref={sortDropdownRef}>
                        <button
                            type="button"
                            onClick={() => setIsSortDropdownOpen(prev => !prev)}
                            className="flex items-center justify-between w-full md:w-auto px-4 py-2 h-9 bg-bg-muted dark:bg-bg-muted border border-border-base dark:border-border-muted rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary-accent text-sm shadow-sm text-text-base dark:text-text-base"
                        >
                            <span>{sortOptions[sortBy]}</span>
                            <ChevronDown className={`w-4 h-4 ml-2 transition-transform ${isSortDropdownOpen ? 'rotate-180' : ''}`} />
                        </button>
                        {isSortDropdownOpen && (
                            <div className="absolute top-full right-0 mt-2 w-48 bg-white dark:bg-zinc-900 rounded-xl shadow-2xl border border-gray-100 dark:border-zinc-800 z-20 p-1.5 animate-in fade-in zoom-in-95 duration-200 origin-top-right ring-1 ring-black/5">
                                <ul className="p-1">
                                    {Object.entries(sortOptions).map(([value, label]) => (
                                        <li key={value}>
                                            <button
                                                onClick={() => { setSortBy(value); setIsSortDropdownOpen(false); }}
                                                className={`w-full text-left px-3 py-2 text-sm rounded-lg transition-colors font-medium ${ sortBy === value ? 'bg-secondary-accent/10 text-secondary-accent' : 'text-gray-700 dark:text-gray-300 hover:bg-secondary-accent/10 hover:text-secondary-accent dark:hover:bg-secondary-accent/20 dark:hover:text-secondary-accent' }`}
                                            >
                                                {label}
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>
                    <DateRangePicker onApply={setDateRange} initialRange={dateRange || undefined} />
                    <div className="relative">
                    <Button ref={filterButtonRef} variant="outline" onClick={() => setIsFilterOpen(p => !p)} leftIcon={<SlidersHorizontal className="w-4 h-4"/>}>Filter</Button>
                    {isFilterOpen && (portalRoot ? createPortal(renderFilterPanel(), portalRoot) : renderFilterPanel())}
                    </div>
                </div>
            </div>
          <Button onClick={handleRefresh} variant="outline" size="sm" isLoading={isRefreshing} leftIcon={<RefreshCw className="w-4 h-4" />}>Refresh</Button>
          {canCreateClients && (
            <Button onClick={onAddClient} variant="primary" size="sm" leftIcon={<PlusIcon />}>
              Add New Client
            </Button>
          )}
        </div>
      }
      className="h-full flex flex-col"
      contentClassName="flex-grow flex flex-col min-h-0 p-0"
    >
      <div className={`flex-grow min-h-0 overflow-y-auto p-4 transition-opacity duration-300 ${isRefreshing ? 'opacity-50 pointer-events-none' : 'opacity-100'}`}>
        {filteredAndSortedClients.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
            <UserCircleIcon />
            <p className="text-slate-500 dark:text-slate-400 mt-4 text-lg">No clients match your criteria.</p>
            {searchTerm === '' && industryFilters.size === 0 && tagFilters.size === 0 && paymentModeFilters.size === 0 && documentTypeFilters.size === 0 && invoiceRequiredFilter === 'all' && !billsToMakeOnly && canCreateClients && (
                <>
                <p className="text-slate-400 dark:text-slate-500 text-sm">Get started by adding your first client.</p>
                <Button onClick={onAddClient} variant="outline" size="sm" className="mt-6" leftIcon={<PlusIcon />}>
                    Add Client
                </Button>
                </>
            )}
            </div>
        ) : (
          <>
            <div className="overflow-x-auto rounded-lg border border-border-base dark:border-border-muted">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
                <thead className="bg-slate-50 dark:bg-slate-700/50">
                <tr>
                    <th scope="col" className="px-6 py-3.5 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Client</th>
                    <th scope="col" className="px-6 py-3.5 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Industry</th>
                    <th scope="col" className="px-6 py-3.5 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Payment Mode</th>
                    <th scope="col" className="px-6 py-3.5 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Document Type</th>
                    <th scope="col" className="px-6 py-3.5 text-right text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Balance Due</th>
                    <th scope="col" className="px-6 py-3.5 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Health</th>
                    <th scope="col" className="px-6 py-3.5 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Audit</th>
                    {(canEditClients || canDeleteClients) && <th scope="col" className="px-6 py-3.5 text-right text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Actions</th>}
                </tr>
                </thead>
                <tbody className="bg-white dark:bg-slate-800 divide-y divide-slate-200 dark:divide-slate-700">
                {paginatedData.map((client, index) => {
                    const clientAudit = marketingAudits.find(audit => audit.clientId === client.id && (audit.status === 'Completed' || audit.status === 'ReviewPending'));
                    const clientHealth = computeClientHealth(client, invoices, projects);
                    return (
                    <tr 
                        key={client.id} 
                        className={`transition-colors cursor-pointer hover:bg-highlight-accent dark:hover:bg-slate-700/60 ${index % 2 === 0 ? 'bg-white dark:bg-slate-800' : 'bg-slate-50/50 dark:bg-slate-800/50'}`}
                        onClick={() => onSelectClientForDetail(client)}
                    >
                    <td className="px-6 py-3 align-top text-sm">
                        <div className="font-semibold text-premium-accent dark:text-premium-accent-dark">{client.name}</div>
                        {client.companyName && <div className="text-slate-600 dark:text-slate-300">{client.companyName}</div>}
                        {!client.isInternal && (() => {
                            const act = clientActivity(client);
                            return act.active ? (
                                <span className="inline-flex items-center gap-1 mt-0.5 mr-1 px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap bg-emerald-100 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Active
                                </span>
                            ) : (
                                <span
                                    title={act.since ? `No running service since ${new Date(act.since).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}` : 'No active service yet'}
                                    className="inline-flex items-center gap-1 mt-0.5 mr-1 px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap bg-slate-200 text-slate-600 dark:bg-slate-600/40 dark:text-slate-300"
                                >
                                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400" /> Non-active{act.since ? ` · ${sinceLabel(act.since)}` : ''}
                                </span>
                            );
                        })()}
                        {(() => {
                            const open = opportunities.filter(o => o.clientId === client.id && (o.stage === 'Interested' || o.stage === 'Quote sent'));
                            if (!open.length || client.isInternal) return null;
                            const first = open[0];
                            return (
                                <span title={open.map(o => `${o.service} (${o.stage})`).join(', ')} className="inline-block mt-0.5 mr-1 px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap bg-sky-100 text-sky-800 dark:bg-sky-400/20 dark:text-sky-300">
                                    Upsell: {first.service}{open.length > 1 ? ` +${open.length - 1}` : first.amount ? ` ${inrFmt(first.amount)}` : ''}
                                </span>
                            );
                        })()}
                        {(() => {
                            const n = (client.billReminders || []).filter(r => r.status === 'open').length;
                            if (!n || client.isInternal) return null;
                            const overdue = (client.billReminders || []).some(r => r.status === 'open' && (r.dueDate || '').slice(0, 10) < new Date().toISOString().slice(0, 10));
                            return <span title="A bill still has to be made for this client" className={`inline-block mt-0.5 mr-1 px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${overdue ? 'bg-rose-100 text-rose-700 dark:bg-rose-400/20 dark:text-rose-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-400/20 dark:text-amber-300'}`}>🧾 Bill to make{n > 1 ? ` · ${n}` : ''}{overdue ? ' · overdue' : ''}</span>;
                        })()}
                        {client.isInternal && <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-400/20 dark:text-amber-300">Own brand · not billed</span>}
                        {client.email && <div className="text-xs text-slate-500 dark:text-slate-400">{client.email}</div>}
                        {client.website && <a href={client.website.startsWith('http') ? client.website : `https://${client.website}`} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-xs text-sky-600 dark:text-sky-400 hover:underline">{client.website.replace(/^https?:\/\//,'').replace(/\/$/,'')}</a>}
                    </td>
                    <td className="px-6 py-3 align-top text-sm text-slate-600 dark:text-slate-300">{client.industry || 'N/A'}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                        {(() => {
                            if (client.isInternal) return <span className="text-slate-400">—</span>;
                            const pmStyle = paymentModeStyle(client.paymentMode);
                            return (
                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${pmStyle.className}`}>
                                    <span>{pmStyle.icon}</span>
                                    <span>{pmStyle.label}</span>
                                </span>
                            );
                        })()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                        {(() => {
                            if (client.isInternal) return <span className="text-slate-400">—</span>;
                            const dtStyle = documentTypeStyle(getDocumentType(client));
                            const noInvoice = !isInvoiceRequired(client);
                            // H5: "changed" mark if the billing type changed in the last 90 days.
                            const ninetyAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
                            const recentChange = (client.billingHistory || [])
                                .filter(e => e.kind === 'doc-type-changed' && e.at >= ninetyAgo)
                                .sort((a, b) => b.at.localeCompare(a.at))[0];
                            return (
                                <div className="flex items-center gap-1.5">
                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${dtStyle.className}`}>
                                        <span>{dtStyle.icon}</span>
                                        <span>{dtStyle.label}</span>
                                    </span>
                                    {recentChange && (
                                        <span
                                            title={`Was ${recentChange.prevDocType || 'different'} until ${new Date(recentChange.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' })}`}
                                            className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300"
                                        >
                                            changed
                                        </span>
                                    )}
                                    {noInvoice && (
                                        <span
                                            title="Excluded from bulk invoice generation and automated invoice emails"
                                            className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
                                        >
                                            No invoice
                                        </span>
                                    )}
                                </div>
                            );
                        })()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-semibold">
                        {(() => {
                            if (client.isInternal) return <span className="text-slate-400">—</span>;
                            const bal = balanceForClient(client.id);
                            return <span className={bal > 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}>{bal > 0 ? inrFmt(bal) : bal < 0 ? `${inrFmt(-bal)} advance` : 'Settled'}</span>;
                        })()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                        {client.isInternal ? <span className="text-slate-400">—</span> : (
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${getHealthBadgeClasses(clientHealth)}`}>
                            {clientHealth}
                        </span>
                        )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                        {clientAudit && canViewAuditDetails ? (
                            <Button variant="outline" size="xs" onClick={(e) => { e.stopPropagation(); onViewAuditDetail(clientAudit); }}>
                                View Report
                            </Button>
                        ) : (
                            <span></span> 
                        )}
                    </td>
                    {(canEditClients || canDeleteClients) && (
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-1.5">
                        {canViewProjects && (
                             <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); onOpenProjectsDrawer({ clientId: client.id });}} aria-label={`View projects for ${client.name}`} title="View Projects" className="text-slate-600 dark:text-slate-400 p-1.5">
                                <FolderKanban className="w-5 h-5"/>
                            </Button>
                        )}
                        {canEditClients && (
                            <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); onEditClient(client);}} aria-label={`Edit ${client.name}`} title="Edit Client" className="text-slate-600 dark:text-slate-400 p-1.5">
                            <EditIcon />
                            </Button>
                        )}
                        {canDeleteClients && (
                            <Button variant="ghost" size="sm" onClick={(e) => {
                                e.stopPropagation();
                                if (window.confirm(`Are you sure you want to delete client ${client.name}? This will also delete their invoices.`)) {
                                    onDeleteClient(client.id);
                                }
                            }} 
                            className="text-red-500 dark:text-red-400 p-1.5"
                            aria-label={`Delete ${client.name}`}
                            title="Delete Client">
                            <TrashIcon />
                            </Button>
                        )}
                        </td>
                    )}
                    </tr>
                );
                })}
                </tbody>
            </table>
            </div>
            <Pagination {...paginationProps} />
          </>
        )}
      </div>
    </Card>
  );
};
