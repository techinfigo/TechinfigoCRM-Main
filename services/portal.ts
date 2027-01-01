import { auth } from '../firebase';
import type { Client, ClientPlanItem, Invoice, Payment, Proposal, Lead } from '../types';
import { invoiceBalance, isBillable } from '../selectors/money';

/**
 * Client portal (www.techinfigo.com/portal), handled by the website. The CRM
 * gives access, sends each client only their own snapshot, and pulls back
 * what they approved or asked to change.
 */
const ENDPOINT = `${(process.env.WEBSITE_URL || 'https://www.techinfigo.com').replace(/\/$/, '')}/api/portal-admin`;
export const PORTAL_URL = `${(process.env.WEBSITE_URL || 'https://www.techinfigo.com').replace(/\/$/, '')}/portal`;

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in again.');
  const idToken = await user.getIdToken();
  const res = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken, ...body }) });
  const json = (await res.json().catch(() => ({}))) as T & { ok?: boolean; error?: string };
  if (!res.ok || !json.ok) throw new Error(json.error || `Something went wrong (${res.status}).`);
  return json;
}

export const setupPortal = (clientId: string, phone: string, password: string, enabled: boolean, businessType?: string) =>
  call<{ portal: { enabled: boolean; phone: string; syncedAt: number } }>({ action: 'setup', clientId, phone, password: password || undefined, enabled, businessType: businessType || undefined });

/** The agency's pipeline presets for a client's portal leads (Audit stage removed). */
export const BUSINESS_PIPELINES: { id: string; label: string }[] = [
  { id: 'general', label: 'General / Sales' },
  { id: 'clinic', label: 'Clinic / Healthcare' },
  { id: 'realestate', label: 'Real Estate' },
  { id: 'coaching', label: 'Coaching / Education' },
  { id: 'restaurant', label: 'Restaurant / Food' },
  { id: 'retail', label: 'Shop / Showroom' },
  { id: 'hotel', label: 'Hotel / Travel' },
  { id: 'd2c', label: 'D2C / Online Store' },
];

export type PortalRole = 'manager' | 'sales' | 'reception' | 'siteteam';
export type PortalTeamMember = { name: string; phone: string; role?: PortalRole };
/** Add / update / remove a client's portal team. Each staff logs in with their own number + password. */
export const setPortalTeam = (clientId: string, members: { name: string; phone: string; password?: string; role?: PortalRole }[]) =>
  call<{ team: PortalTeamMember[] }>({ action: 'team', clientId, members });

/** Step 3: set a client's numeric limits (max team members, etc.). */
export const setPortalLimits = (clientId: string, limits: { maxTeam?: number; maxSiteTeam?: number; callNumbers?: number }) =>
  call<{ ok: true }>({ action: 'limits', clientId, limits });

export const PORTAL_ROLES: { id: PortalRole; label: string; hint: string }[] = [
  { id: 'manager', label: 'Manager', hint: 'All leads, add/edit, change stage' },
  { id: 'sales', label: 'Sales', hint: 'Only their own leads, add/edit, change stage' },
  { id: 'reception', label: 'Reception / Front desk', hint: 'Add leads, mark visits' },
  { id: 'siteteam', label: 'Site Team', hint: 'Only their visits, no adding' },
];

export const syncPortal = (clientId: string, snapshot: unknown) => call<{ ok: true }>({ action: 'sync', clientId, snapshot });

/** Tell the portal a lead was deleted in the CRM, so it drops it and never brings it back. */
export const deletePortalLeads = (clientId: string, leadIds: string[]) => call<{ ok: true }>({ action: 'deleteLead', clientId, leadIds });
/** Step 11A: lift the tombstone on restored leads so they can return to the portal. */
export const restorePortalLeads = (clientId: string, leadIds: string[]) => call<{ ok: true }>({ action: 'restoreLead', clientId, leadIds });

/** Which portal tabs are unlocked for this client. Leads is always on. */
export const PORTAL_FEATURE_OPTIONS: { id: string; label: string }[] = [
  { id: 'leads', label: 'Leads' },
  { id: 'customers', label: 'Customers (converted leads)' },
  { id: 'siteteam', label: 'Site Team (visit marking)' },
  { id: 'sources', label: 'Lead Sources (read-only)' },
  { id: 'home', label: 'Dashboard (Home)' },
  { id: 'calendar', label: 'Content Calendar' },
  { id: 'payments', label: 'Finances' },
  { id: 'docs', label: 'Documents' },
  { id: 'apps', label: 'Connect / Integrations' },
];
export const setPortalFeatures = (clientId: string, features: string[]) => call<{ ok: true }>({ action: 'features', clientId, features });

/** Step 2: switch a client's portal to the new 5-stage pipeline ('v2') or back to legacy (''). */
export const setPortalStageModel = (clientId: string, model: 'v2' | '') => call<{ ok: true }>({ action: 'stageModel', clientId, model });

/** #4 Lead powers (leadPowersV1): push per-role power overrides to the portal. */
export const setPortalRolePerms = (clientId: string, rolePerms: Record<string, Record<string, boolean>>) => call<{ ok: true }>({ action: 'rolePerms', clientId, rolePerms });

/** #4 Stage 2 (leadPowersV1): push per-role allowed stage ids to the portal. */
export const setPortalRoleStages = (clientId: string, roleStages: Record<string, string[]>) => call<{ ok: true }>({ action: 'roleStages', clientId, roleStages });

/** Step 7: the client's lead-capture webhook base URL. */
export const WEBHOOK_BASE = `${(process.env.WEBSITE_URL || 'https://www.techinfigo.com').replace(/\/$/, '')}/api/hooks/in`;
/** Step 7: get a client's lead-capture webhook token. */
export const getPortalWebhook = (clientId: string) => call<{ token: string }>({ action: 'webhookInfo', clientId }).then((r) => r.token);

/** Step 8: send a test email to confirm the email service is set up. */
export const sendTestEmail = (to: string) => call<{ ok: true }>({ action: 'testEmail', to });

/** Phase 4: a client's portal-only data (Customers + team) for the Clients workspace. */
export type ClientCustomer = { id: string; leadId: string; name: string; phone: string; total: number; repeat?: boolean; purchases: { amount: number; date: string; item?: string }[] };
export type ClientExtras = { ok: boolean; businessType: string; stageV2: boolean; customers: ClientCustomer[]; members: { name: string; phone: string; role: string }[]; fieldMap?: Record<string, string>; trashedCount?: number };
export const getClientExtras = (clientId: string) => call<ClientExtras>({ action: 'clientExtras', clientId });

/** Super-admin only: permanently empty a client portal's Trash (agency CRM keeps its copy). */
export const emptyPortalTrash = (clientId: string) => call<{ ok: true; emptied: number }>({ action: 'emptyTrash', clientId });
/** Form mapping: save a client's per-form field override (their field → our field). */
export const setPortalFieldMap = (clientId: string, fieldMap: Record<string, string>) => call<{ ok: true }>({ action: 'fieldMap', clientId, fieldMap });
/** Phase 4 (b): super-admin moves a client lead's stage from the Clients workspace. */
export const adminSetLeadStage = (clientId: string, leadId: string, stage: string, reason?: string, convert?: { amount: number; date: string; item?: string }) =>
  call<{ ok: true }>({ action: 'adminSetStage', clientId, leadId, stage, ...(reason ? { reason } : {}), ...(convert ? { convert } : {}) });

/** The 5 client stages with the right labels for a business type (CRM Clients workspace). */
export const CLIENT_STAGE_IDS = ['new', 'contacted', 'interested', 'converted', 'lost'] as const;
export type ClientStageId = typeof CLIENT_STAGE_IDS[number];
const CLIENT_STAGE_LABELS: Record<string, Record<ClientStageId, string>> = {
  general: { new: 'New Lead', contacted: 'Contacted', interested: 'Interested', converted: 'Converted', lost: 'Lost' },
  clinic: { new: 'New Enquiry', contacted: 'Contacted', interested: 'Appointment Booked', converted: 'Patient Visited', lost: 'Lost' },
  realestate: { new: 'New Lead', contacted: 'Contacted', interested: 'Site Visit Scheduled', converted: 'Booking Done', lost: 'Lost' },
  coaching: { new: 'New Enquiry', contacted: 'Contacted', interested: 'Demo Scheduled', converted: 'Admission Done', lost: 'Lost' },
};
export const clientStageLabel = (businessType: string | undefined, id: ClientStageId): string =>
  (CLIENT_STAGE_LABELS[businessType || 'general'] || CLIENT_STAGE_LABELS.general)[id];
export const LOST_REASONS = ['Not Interested', 'Junk / Wrong Lead', 'Too Expensive', 'Bought Elsewhere', 'No Response'];

/** Step 1c: last automatic server backup status (for the Backup & Safety card). */
export type BackupStatus = { configured: boolean; lastAt: number | null; dateKey: string | null; docCount: number; bytes: number; ok: boolean; stale: boolean };
export const getBackupStatus = () => call<{ backup: BackupStatus }>({ action: 'backupStatus' });

/** Phase 11b: Bug Inbox. */
export type BugReport = { id: string; clientId: string; clientName: string; by: string; text: string; status: string; at: number };
export const getBugReports = () => call<{ bugs: BugReport[] }>({ action: 'bugList' });
export const addBugReport = (text: string) => call<{ ok: true }>({ action: 'bugAdd', text });
export const setBugStatus = (bugId: string, status: 'open' | 'fixed') => call<{ ok: true }>({ action: 'bugStatus', bugId, status });
/** Step 1c: trigger a server backup right now (e.g. before a migration). */
export const runBackupNow = () => call<{ backup: unknown }>({ action: 'runBackupNow' });

/** Step 10: optional automations on/off per client. */
export const setPortalAutomations = (clientId: string, automations: { whatsappWelcome?: boolean; sourceSummary?: boolean; monthlyReport?: boolean }) => call<{ ok: true }>({ action: 'automations', clientId, automations });
/** Step 10C: generate this month's report for a client now. */
export const generatePortalReport = (clientId: string, month?: string) => call<{ ok: true }>({ action: 'generateReport', clientId, month });

export type PortalAction = { id: string; clientId: string; planId: string; action: 'approve' | 'change'; comment: string; at: number; leadId?: string; leadStatus?: string; leadNote?: string; leadNew?: boolean; leadEdit?: boolean; leadCompany?: string; leadAddress?: string; leadPriority?: string; leadHot?: boolean; leadName?: string; leadPhone?: string; leadNextFollowUp?: string; leadActivityType?: string; leadActivityNote?: string; leadDetails?: Record<string, string>; leadStage?: string; leadStageAt?: string; leadLostReason?: string };
export const pullPortalActions = () => call<{ actions: PortalAction[] }>({ action: 'pull' }).then((r) => r.actions || []);
export const ackPortalActions = (ids: string[]) => call<{ ok: true }>({ action: 'ack', ids });

// contentCalendarV1 Stage 5: "Needs my attention" — content approvals / change requests
// / edits by clients. Read-only feed; mark reviewed to clear.
export type ContentReview = { id: string; clientId: string; planId: string; cact: 'approve' | 'change' | 'edit' | 'comment' | 'suggest'; field?: string; topic: string; format: string; comment?: string; by: string; at: number };
export const pullContentReviews = () => call<{ reviews: ContentReview[] }>({ action: 'contentReviews' }).then((r) => r.reviews || []);
export const markContentReviewed = (ids: string[]) => call<{ ok: true }>({ action: 'contentReviewed', ids });
export const contentReply = (clientId: string, planId: string, text: string) => call<{ ok: true }>({ action: 'contentReply', clientId, planId, text });
export const acceptSuggestion = (clientId: string, planId: string) => call<{ ok: true }>({ action: 'acceptSuggestion', clientId, planId });
export const returnSuggestion = (clientId: string, planId: string, reason: string) => call<{ ok: true }>({ action: 'returnSuggestion', clientId, planId, reason });

// errorLogV1 Stage 2: ask the server to email the agency on a serious error (grouped + rate-limited server-side).
export const sendErrorAlert = (p: { sig: string; message: string; page: string; action: string; count: number }) => call<{ ok: true; alert: string }>({ action: 'errorAlert', ...p });

/** A readable starter password, e.g. "jain-4821". The client can change it. */
export function makePassword(client: Client): string {
  const word = (client.companyName || client.name || 'client').toLowerCase().replace(/[^a-z]/g, '').slice(0, 6) || 'client';
  const n = new Uint32Array(1);
  crypto.getRandomValues(n);
  return `${word}-${1000 + (n[0] % 9000)}`;
}

/** Only what this client may see: no notes, costs, logins or other clients. */
export function buildSnapshot(
  client: Client,
  plans: ClientPlanItem[],
  invoices: Invoice[],
  payments: Payment[],
  proposals: Proposal[],
  contact: { upiId?: string; name?: string; phone?: string },
  leads: Lead[] = [],
) {
  const from = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10);
  const mine = invoices.filter((i) => i.clientId === client.id && isBillable(i));
  return {
    business: client.companyName || client.name,
    person: client.primaryContactName || client.name,
    plans: plans
      .filter((p) => p.clientId === client.id && p.date >= from)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((p) => ({
        id: p.id,
        date: p.date,
        time: p.time,
        kind: p.kind,
        title: p.title,
        platforms: p.platforms || [],
        status: p.status,
        previewUrl: p.previewUrl,
        postUrl: p.postUrl,
        hook: p.hook,
        script: p.script,
        caption: p.caption,
        cta: p.cta,
        clientComment: p.clientComment,
        changeRequested: p.changeRequested || undefined,
      })),
    invoices: mine.map((inv) => {
      const b = invoiceBalance(inv, client, invoices, payments);
      const invPayments = payments
        .filter((p) => p.invoiceId === inv.id)
        .sort((a, c) => a.paymentDate.localeCompare(c.paymentDate))
        .map((p) => ({ amount: p.amount, date: p.paymentDate, mode: p.paymentMethod }));
      return {
        id: inv.id, number: inv.invoiceNumber, issueDate: inv.issueDate, dueDate: inv.dueDate,
        total: b.total, paid: b.paid, due: b.isPaid ? 0 : b.due, status: b.isPaid ? 'Paid' : inv.status,
        gst: inv.isOfficial !== false && (inv.taxRate || 0) > 0,
        taxRate: inv.taxRate || 0,
        paidDate: inv.paidDate || (invPayments.length ? invPayments[invPayments.length - 1].date : undefined),
        payments: invPayments,
      };
    }),
    services: (client.agreedServices || []).map((s) => ({ name: s.name, cost: s.cost, billingType: s.billingType })),
    docs: proposals
      .filter((p) => p.publicUrl && (p.clientId === client.id || (client.convertedFromLeadId && p.clientId === client.convertedFromLeadId)))
      .map((p) => ({ title: `Proposal ${p.design?.number || p.proposalNumber}`, url: p.publicUrl!, date: (p.generatedDate || '').slice(0, 10) })),
    leads: leads
      .filter((l) => l.clientId === client.id)
      .sort((a, b) => (b.dateAdded || '').localeCompare(a.dateAdded || ''))
      .map((l) => ({
        id: l.id,
        name: l.name || 'Lead',
        company: l.companyName || '',
        phone: l.phone || '',
        email: l.email || '',
        address: l.address || '',
        source: l.source || '',
        status: (l.status === 'Audit in Progress' ? 'Contacted' : l.status) as 'New Lead' | 'Contacted' | 'Proposal Sent' | 'Negotiation' | 'Closed Won' | 'Closed Lost',
        // Form mapping: surface the client stage (e.g. a website booking date moved the
        // lead to "interested") so the portal shows it on the right stage. Only emitted
        // when set — leads without a clientStage are unchanged (derive from status).
        ...(l.clientStage ? { stage: clientStageLabel(client.portal?.businessType, l.clientStage as ClientStageId) } : {}),
        note: l.notes || '',
        at: l.dateAdded || '',
        nextFollowUp: l.nextFollowUpDateTime || '',
        // Carry portal details (e.g. clinic appointment) so they round-trip and
        // survive even if the portal's own durable store ever misses them.
        ...(l.details && Object.keys(l.details).length ? { details: l.details } : {}),
        // Lead tag(s) — e.g. which property/service this lead is for. Carried so the
        // portal can show and filter by them. Label varies by business template.
        ...(l.interestTags && l.interestTags.length ? { interestTags: l.interestTags } : {}),
        activity: (l.followUpHistory || [])
          .slice()
          .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''))
          .slice(0, 10)
          .map((f) => ({ type: f.followUpType || 'Other', note: f.note || '', at: f.timestamp || '' })),
      })),
    upiId: contact.upiId || '',
    contactName: contact.name || '',
    contactPhone: contact.phone || '',
    // Seed list of lead tags (e.g. the client's properties / services), from the
    // Client CRM. The client can add more of their own inside the portal.
    interestTagDefs: (client.interestTagDefs || [])
      .filter((t) => t.active !== false)
      .map((t) => ({ id: t.id, name: t.name, color: t.color || '#fcb632' })),
  };
}
