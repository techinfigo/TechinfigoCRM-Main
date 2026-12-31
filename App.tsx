import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
  Lead,
  Client,
  Project,
  Task,
  Invoice,
  Payment,
  Expense,
  TeamMember,
  AppSettings,
  View,
  FeatureKey,
  PermissionAction,
  ActivityLogItem,
  MarketingAuditRequest,
  Proposal,
  OnboardingKickoffData,
  Campaign,
  EmailMessage,
  EmailFolder,
  ChatContact,
  ChatMessage,
  LeaveRequest,
  CustomCalendarEvent,
  LeaveRequestStatus,
  DailyAttendanceRecord,
  PerformanceReview,
  HRDocument,
  PayrollRecord,
  RoleDefinition,
  ApiKey,
  Webhook,
  EmailTemplate,
  CustomField,
  TimeLog,
  SavedTaskView,
  AppNotification,
  ClientDocument,
  InvoiceStatus,
  AuditRecord,
  SOP,
  BackupData,
  Audit,
  ModalType,
  ProposalStatus,
  calculateInvoiceGrandTotal,
} from "./types";
import {
  load,
  save,
  KEYS,
  validateBackupFile,
  importData as processImportData,
  exportData,
  repairStorage,
} from "./storage";
import LoginPage from "./components/LoginPage";
import { Sidebar } from "./components/Sidebar";
import { TopNavbar } from "./components/TopNavbar";
import { MobileBottomNav } from "./components/MobileBottomNav";
import { QuickAddLead } from "./components/leads/QuickAddLead";
import { TrashModal } from "./components/leads/TrashModal";
import { ClientsWorkspace } from "./components/clients_workspace/ClientsWorkspace";
import { AddMenu, type AddMenuItem } from "./components/AddMenu";
import { invoicesNowPaid, clientAccount } from "./selectors/money";
import { getDocumentType, invoiceBillingDefaults } from "./selectors/clientBilling";
import type { Opportunity, PaymentMethod, ClientPlanItem, TrashedLead, BillReminder, BillingEvent } from "./types";
import { UserPlus, Briefcase, ClipboardCheck, FolderKanban, FileText, Wallet, Receipt, ListPlus } from "lucide-react";
import { DashboardView } from "./components/views/DashboardView";
import { SelfCheckIn } from "./components/hr_module/SelfCheckIn";
import { LeadsView } from "./components/views/LeadsView";
import { ClientsView } from "./components/views/ClientsView";
import ClientDetailView from "./components/views/ClientDetailView";
import LeadDetailView from "./components/views/LeadDetailView";
import { ProjectDetailView } from "./components/views/ProjectDetailView";
import { ProjectsView } from "./components/views/ProjectsView";
import { TasksView } from "./components/views/TasksView";
import { FinanceView } from "./components/views/FinanceView";
import { HRModuleView } from "./components/views/hr_module/HRModuleView";
import { CalendarView } from "./components/views/CalendarView";
import { SettingsView } from "./components/views/SettingsView";
import { PackageRatesSettingsView } from "./components/settings/sections/PackageRatesSettingsView";
import { PackageBuilderView } from "./components/settings/sections/PackageBuilderView";
import { UserProfileView } from "./components/views/UserProfileView";
import { CommunicationView } from "./components/views/CommunicationView";
import { OnboardingView } from "./components/views/OnboardingView";
import { MyTasksView } from "./components/views/MyTasksView";
import { SOPLibraryView } from "./components/views/SOPLibraryView";
import { AuditsView } from "./components/views/AuditsView";
import { ToolsView } from "./components/views/ToolsView";
import { ClientFormModal } from "./components/modals/ClientFormModal";
import { ProjectFormModal } from "./components/modals/ProjectFormModal";
import { StartProjectPrompt } from "./components/projects/StartProjectPrompt";
import { buildTemplateWork, buildSocialPlans, templateByKey, templateForService, monthKey, monthLabel, addDays, type TemplateKey } from "./components/projects/projectTemplates";
import { LeadFormModal } from "./components/modals/LeadFormModal";
import { InvoiceFormModal } from "./components/modals/InvoiceFormModal";
import { ExpenseFormModal } from "./components/modals/ExpenseFormModal";
import { TaskFormModal } from "./components/modals/TaskFormModal";
import { AuditReportModal } from "./components/modals/AuditReportModal";
import { AuditFormModal } from "./components/modals/AuditFormModal";
import { AuditRequestFormModal } from "./components/modals/AuditRequestFormModal";
import { CampaignFormModal } from "./components/modals/CampaignFormModal";
import { EmailComposeModal } from "./components/modals/EmailComposeModal";
import { ViewEmailModal } from "./components/modals/ViewEmailModal";
import { SendInvoiceModal } from "./components/modals/SendInvoiceModal";
import {
  PaymentFormModal,
  PaymentFormData,
} from "./components/modals/PaymentFormModal";
import { InvoiceBillModal } from "./components/modals/InvoiceBillModal";
import { FollowUpFormModal } from "./components/modals/FollowUpFormModal";
import { TeamActionModal } from "./components/modals/TeamActionModal";
import { MarkAttendanceModal } from "./components/modals/hr_module/MarkAttendanceModal";
import { ApproveLeavesModal } from "./components/modals/hr_module/ApproveLeavesModal";
import { UploadHRDocumentModal } from "./components/modals/hr_module/UploadHRDocumentModal";
import { ScheduleExitInterviewModal } from "./components/modals/hr_module/ScheduleExitInterviewModal";
import { OnboardingChecklistModal } from "./components/modals/hr_module/OnboardingChecklistModal";
import { ExitChecklistModal } from "./components/modals/hr_module/ExitChecklistModal";
import { PayslipModal } from "./components/modals/hr_module/PayslipModal";
import { ProcessSalaryModal } from "./components/modals/hr_module/ProcessSalaryModal";
import { PerformanceReviewModal } from "./components/modals/hr_module/PerformanceReviewModal";
import { TeamMemberHRDetailModal } from "./components/modals/hr_module/TeamMemberHRDetailModal";
import { TeamMemberHRFormModal } from "./components/modals/tmr_module/TeamMemberHRFormModal";
import { ProposalFormModal } from "./components/modals/ProposalFormModal";
import { ProposalBuilderModal } from "./components/proposals/ProposalBuilderModal";
import { CustomFieldFormModal } from "./components/modals/CustomFieldFormModal";
import { KickoffFormModal } from "./components/modals/KickoffFormModal";
import { SendProposalModal } from "./components/modals/SendProposalModal";
import { CampaignReportModal } from "./components/modals/CampaignReportModal";
import { CalendarEventDetailModal } from "./components/modals/CalendarEventDetailModal";
import { TimeLogFormModal } from "./components/modals/TimeLogFormModal";
import { ImportConfirmationModal } from "./components/modals/ImportConfirmationModal";
import { ConfirmationModal } from "./components/modals/ConfirmationModal";
import { SOPFormModal } from "./components/modals/SOPFormModal";
import { ClientReportModal } from "./components/modals/ClientReportModal";

import { ToastContainer } from "./components/common/ToastContainer";
import { useToast } from "./hooks/useToast";
import { ToastData, LeadStatus } from "./types";

// Detail Panels
import { InvoiceDetailPanel } from "./components/panels/InvoiceDetailPanel";
import { ProposalDetailPanel } from "./components/panels/ProposalDetailPanel";
import { CreateProposalPanel } from "./components/panels/CreateProposalPanel";
import { ProjectsDrawer } from "./components/drawers/ProjectsDrawer";

// Selectors & Utils
import { getAllTasks } from "./selectors/tasksSelectors";
import { useCrossTabSync } from "./hooks/useCrossTabSync";
import { useUndoRedo } from "./hooks/useUndoRedo";
import { useReminders } from "./hooks/useReminders";
import { useDiagnostics } from "./hooks/useDiagnostics";
import { UrlErrorBanner } from "./components/common/UrlErrorBanner";
import NeedsAttentionPanel from "./components/NeedsAttentionPanel";
import { wireGlobalErrorHandlers, setErrorContext } from "./services/errorLog";
import ReportProblemButton from "./components/ReportProblemButton";
import ConsentGate, { CONSENT_PERMISSIONS } from "./components/ConsentGate";
import { recordConsent } from "./services/consent";
import { auth, isFirebaseConfigured } from "./firebase";
import { subscribeToTasks, saveTaskToCloud, deleteTaskFromCloud } from "./taskSync";
import { saveLeadToCloud, deleteLeadFromCloud, subscribeToLeads } from "./leadSync";
import { leadMirrorEnabled, leadReadFromRecordsEnabled, workspacesEnabled, clientLeadsOutEnabled } from "./phase2Flags";
import { useWebsiteEnquiries, isAutoAddEnquiry, toLead as enquiryToLead } from "./components/leads/WebsiteEnquiriesPanel";
import { answersToCredentials, listCredRequests, removeCredRequest } from "./services/credRequests";
import { bestProposalFor, mergeAgreedServices, proposalToAgreedServices } from "./services/proposalToServices";
import { ackPortalActions, buildSnapshot, deletePortalLeads, restorePortalLeads, pullPortalActions, syncPortal } from "./services/portal";
import { IntegrationsHub } from "./components/views/IntegrationsHub";

interface AppProps {
    onSignOut?: () => void;
}

export const App: React.FC<AppProps> = ({ onSignOut }) => {
  // --- State Management ---
  const [currentUser, setCurrentUser] = useState<TeamMember | null>(() =>
    load(KEYS.currentUser, null),
  );
  const [currentView, setCurrentView] = useState<View>("DASHBOARD");
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false);
  // Opened from a phone alert ("?view=LEADS" / "?view=MY_TASKS"): jump straight to that screen.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const v = params.get("view");
    if (v === "LEADS" || v === "MY_TASKS" || v === "DASHBOARD" || v === "CLIENTS") setCurrentView(v);
    if (v || params.get("source")) window.history.replaceState(null, "", window.location.pathname);
  }, []);
  // New enquiries (website + ads) waiting in Leads -> Enquiries; shown as the Leads sidebar number.
  const enquiriesState = useWebsiteEnquiries();
  const newEnquiries = enquiriesState.counts.new;
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">(
    () => load(KEYS.theme, "light") as "light" | "dark",
  );

  const { toasts, addToast, removeToast } = useToast();

  // --- CORE DATA & UNDO/REDO HOOKS ---
  const { state: leads, set: setLeads, hydrate: hydrateLeads } = useUndoRedo<Lead>(
    KEYS.leads,
    load(KEYS.leads, []),
    addToast,
  );
  // Always-current leads, for use inside async subscription callbacks (which
  // otherwise capture a stale `leads` from their render).
  const leadsRef = useRef(leads);
  leadsRef.current = leads;

  // --- Client-CRM Step 1: two workspaces (My Agency / Clients) ---
  // All OFF unless the `crm_workspaces` flag is on; then the CRM shows a switch
  // and filters leads by whether they belong to a client (clientId) or the
  // agency (no clientId). No data is moved — this is a view filter only.
  const wsOn = workspacesEnabled();
  const clOut = clientLeadsOutEnabled();
  const [workspace, setWorkspace] = useState<'agency' | 'clients'>(() => {
    try { return localStorage.getItem('crm_ws_sel') === 'clients' ? 'clients' : 'agency'; } catch { return 'agency'; }
  });
  const [selectedClientId, setSelectedClientId] = useState<string>(() => {
    try { return localStorage.getItem('crm_ws_client') || 'all'; } catch { return 'all'; }
  });
  const changeWorkspace = (w: 'agency' | 'clients') => {
    setWorkspace(w);
    try { localStorage.setItem('crm_ws_sel', w); } catch { /* ignore */ }
  };
  const changeSelectedClient = (id: string) => {
    setSelectedClientId(id);
    try { localStorage.setItem('crm_ws_client', id); } catch { /* ignore */ }
  };
  // Leads for the active workspace. Flag OFF => exactly `leads` (no change).
  const visibleLeads = useMemo(() => {
    // Test leads (from the portal's "Send test lead") never show or count anywhere.
    const base = leads.filter((l) => !(l.name || '').startsWith('[TEST]'));
    // clientLeadsOutV1: client leads belong in the Clients workspace, so keep
    // them out of My Leads even when the workspaces split is off.
    if (!wsOn) return clOut ? base.filter((l) => !l.clientId) : base;
    if (workspace === 'agency') return base.filter((l) => !l.clientId);
    return base.filter((l) => l.clientId && (selectedClientId === 'all' || l.clientId === selectedClientId));
  }, [wsOn, clOut, workspace, selectedClientId, leads]);
  /**
   * Free Business Check-up enquiries go straight into Leads (no tap needed),
   * so none is missed. Waits a moment so saved leads have loaded first.
   */
  const autoAddedRef = useRef(new Set<string>());
  const autoAddRef = useRef({ leads, setLeads, setStatus: enquiriesState.setStatus });
  autoAddRef.current = { leads, setLeads, setStatus: enquiriesState.setStatus };
  useEffect(() => {
    if (!enquiriesState.enquiries.some((e) => isAutoAddEnquiry(e) && !autoAddedRef.current.has(e.id))) return;
    const timer = window.setTimeout(() => {
      const { leads, setLeads, setStatus } = autoAddRef.current;
      const todo = enquiriesState.enquiries.filter((e) => isAutoAddEnquiry(e) && !autoAddedRef.current.has(e.id));
      if (!todo.length) return;
      todo.forEach((e) => autoAddedRef.current.add(e.id));
      const fresh = todo.map((e) => ({ e, lead: enquiryToLead(e) })).filter(({ lead }) => !leads.some((l) => l.id === lead.id));
      if (fresh.length) {
        setLeads([...fresh.map((f) => f.lead), ...leads], {
          type: "batch",
          payload: {},
          description: `Added ${fresh.length} lead${fresh.length > 1 ? "s" : ""} from the free check-up form`,
        });
      }
      todo.forEach((e) => void setStatus(e, "imported", { importedLeadId: enquiryToLead(e).id, autoAdded: true }));
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [enquiriesState.enquiries]);

  const { state: clients, set: setClients } = useUndoRedo<Client>(
    KEYS.clients,
    load(KEYS.clients, []),
    addToast,
  );
  const { state: projects, set: setProjects } = useUndoRedo<Project>(
    KEYS.projects,
    load(KEYS.projects, []),
    addToast,
  );
  const { state: tasks, set: setTasks, hydrate: hydrateTasks } = useUndoRedo<Task>(
    KEYS.tasks,
    load(KEYS.tasks, []),
    addToast,
  );

  // Real-time Firestore sync for tasks: a dedicated per-document collection
  // (see taskSync.ts) rather than the generic whole-array blob the rest of
  // the app's data uses, so "My Tasks" stays in sync live and survives a
  // refresh. currentUid is stable for the lifetime of this component — the
  // AuthGate wrapper only mounts App after sign-in completes.
  const currentUid = isFirebaseConfigured ? auth.currentUser?.uid ?? null : null;
  // errorLogV1: attach global error handlers once, and keep the log context fresh.
  useEffect(() => { wireGlobalErrorHandlers(); }, []);
  useEffect(() => { setErrorContext({ role: currentUser?.role || '', clientId: selectedClientId && selectedClientId !== 'all' ? selectedClientId : '' }); }, [currentUser?.role, selectedClientId]);
  // Ids of tasks the user deleted locally. The cloud snapshot can briefly still
  // include a just-deleted task (delete is async / eventually consistent), which
  // would otherwise re-add it. We filter these out of every hydration.
  const deletedTaskIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!currentUid) return;
    const unsubscribe = subscribeToTasks(currentUid, (cloudTasks) => {
      hydrateTasks(cloudTasks.filter((t) => !deletedTaskIdsRef.current.has(t.id)));
    });
    return unsubscribe;
  }, [currentUid, hydrateTasks]);

  // --- PHASE 2 (Step 2A): SAFE MIRROR of leads into the per-record store ---
  // When the `lead_mirror` flag is ON (or we're reading from records in 2C),
  // every new/changed lead is ALSO written to users/{uid}/leads/{id}, and
  // removed leads are deleted there. In 2A this runs in PARALLEL with the blob
  // (still the source of truth), so it can't change what the app shows. We diff
  // against the last-mirrored snapshot so only genuinely-changed leads are
  // written (setDoc is idempotent, so a re-write is harmless anyway).
  const mirroredLeadsRef = useRef<Map<string, string>>(new Map());
  // Ids deleted locally — so an eventually-consistent cloud snapshot can't re-add
  // a just-deleted lead when we're reading live (2C).
  const deletedLeadIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!currentUid || !(leadMirrorEnabled() || leadReadFromRecordsEnabled())) return;
    const prev = mirroredLeadsRef.current;
    const next = new Map<string, string>();
    for (const lead of leads) {
      if (!lead?.id) continue;
      const json = JSON.stringify(lead);
      next.set(lead.id, json);
      if (prev.get(lead.id) !== json) void saveLeadToCloud(currentUid, lead);
    }
    for (const id of prev.keys()) {
      if (!next.has(id)) {
        deletedLeadIdsRef.current.add(id);
        void deleteLeadFromCloud(currentUid, id);
      }
    }
    mirroredLeadsRef.current = next;
  }, [leads, currentUid]);

  // --- PHASE 2 (Step 2C): READ leads live from the per-record store ---
  // Gated on the `lead_read` flag (default OFF; switching it takes effect after a
  // refresh). When ON, the per-record collection becomes the source of truth and
  // two devices / the portal can no longer overwrite each other's whole list.
  // SAFETY: we never blank out a non-empty list with an empty snapshot, and we
  // pre-seed mirroredLeadsRef with the incoming records so the mirror effect
  // above doesn't echo them straight back (no write loop).
  useEffect(() => {
    if (!currentUid || !leadReadFromRecordsEnabled()) return;
    const unsubscribe = subscribeToLeads(currentUid, (records) => {
      const fresh = records.filter((l) => l?.id && !deletedLeadIdsRef.current.has(l.id));
      // Don't let a transient empty/short read wipe the leads that are showing.
      if (fresh.length === 0 && leadsRef.current.length > 0) return;
      const seeded = new Map<string, string>();
      for (const l of fresh) seeded.set(l.id, JSON.stringify(l));
      mirroredLeadsRef.current = seeded;
      hydrateLeads(fresh);
    });
    return unsubscribe;
  }, [currentUid, hydrateLeads]);

  // --- STANDARD STATE (No Undo/Redo yet) ---
  const [invoices, setInvoices] = useState<Invoice[]>(() =>
    load(KEYS.invoices, []),
  );
  const [payments, setPayments] = useState<Payment[]>(() =>
    load(KEYS.payments, []),
  );
  const [opportunities, setOpportunities] = useState<Opportunity[]>(() =>
    load(KEYS.opportunities, []),
  );
  const [clientPlans, setClientPlans] = useState<ClientPlanItem[]>(() =>
    load(KEYS.clientPlans, []),
  );
  /** "Start the project?" after a new client's first money. */
  const [startPrompt, setStartPrompt] = useState<{ clientId: string; reason: string } | null>(null);
  /** Real (paying) clients: own brand (Techinfigo) is left out of money, counts and billing. */
  const billableClients = useMemo(() => clients.filter((c) => !c.isInternal), [clients]);
  const [expenses, setExpenses] = useState<Expense[]>(() =>
    load(KEYS.expenses, []),
  );
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>(() =>
    load(KEYS.teamMembers, []),
  );
  const [marketingAudits, setMarketingAudits] = useState<
    MarketingAuditRequest[]
  >(() => load(KEYS.marketingAudits, []));
  const [auditRecords, setAuditRecords] = useState<AuditRecord[]>(() =>
    load(KEYS.auditRecords, []),
  );
  // Step 11A: Trash — deleted leads kept recoverable for 30 days, then auto-removed.
  const [trashedLeads, setTrashedLeads] = useState<TrashedLead[]>(() => {
    const raw = load<TrashedLead[]>(KEYS.trashedLeads, []);
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    return Array.isArray(raw) ? raw.filter((t) => t && t.lead && (t.deletedAt || 0) > cutoff) : [];
  });
  const [showTrash, setShowTrash] = useState(false);
  // Step 11C: when the last full backup was downloaded (ms epoch, 0 = never).
  const [lastBackupAt, setLastBackupAt] = useState<number>(() => {
    try { return Number(localStorage.getItem(KEYS.lastBackupAt) || 0); } catch { return 0; }
  });
  const [clientDocuments, setClientDocuments] = useState<ClientDocument[]>(() =>
    load(KEYS.clientDocuments, []),
  );
  const [campaigns, setCampaigns] = useState<Campaign[]>(() =>
    load(KEYS.campaigns, []),
  );
  const [proposals, setProposals] = useState<Proposal[]>(() =>
    load(KEYS.proposals, []),
  );
  const [onboardingKickoffData, setOnboardingKickoffData] = useState<
    OnboardingKickoffData[]
  >(() => load(KEYS.onboardingKickoffData, []));
  const [emails, setEmails] = useState<EmailMessage[]>(() =>
    load(KEYS.emails, []),
  );
  const [chatContacts, setChatContacts] = useState<ChatContact[]>(() =>
    load(KEYS.chatContacts, []),
  );
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() =>
    load(KEYS.chatMessages, []),
  );
  const [activeCommunicationTab, setActiveCommunicationTab] = useState<
    "chat" | "gmail"
  >("gmail");
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>(() =>
    load(KEYS.leaveRequests, []),
  );
  const [customCalendarEvents, setCustomCalendarEvents] = useState<CustomCalendarEvent[]>(() =>
    load(KEYS.customCalendarEvents, []),
  );
  const [dailyAttendanceRecords, setDailyAttendanceRecords] = useState<
    DailyAttendanceRecord[]
  >(() => load(KEYS.dailyAttendanceRecords, []));
  const [hrDocuments, setHrDocuments] = useState<HRDocument[]>(() =>
    load(KEYS.hrDocuments, []),
  );
  const [payrollRecords, setPayrollRecords] = useState<PayrollRecord[]>(() =>
    load(KEYS.payrollRecords, []),
  );
  const [performanceReviews, setPerformanceReviews] = useState<
    PerformanceReview[]
  >(() => load(KEYS.performanceReviews, []));
  const [roleDefinitions, setRoleDefinitions] = useState<RoleDefinition[]>(() =>
    load(KEYS.roleDefinitions, []),
  );
  const [emailTemplates, setEmailTemplates] = useState<EmailTemplate[]>(() =>
    load(KEYS.emailTemplates, []),
  );
  const [customFields, setCustomFields] = useState<CustomField[]>(() =>
    load(KEYS.customFields, []),
  );
  const [notifications, setNotifications] = useState<AppNotification[]>(() =>
    load(KEYS.notifications, []),
  );
  const [sops, setSops] = useState<SOP[]>(() => load(KEYS.sops, []));
  const [audits, setAudits] = useState<Audit[]>(() => load(KEYS.audits, []));
  const [activityHistory, setActivityHistory] = useState<ActivityLogItem[]>(
    () => load(KEYS.activityHistory, []),
  );

  const [appSettings, setAppSettings] = useState<AppSettings>(() => {
    const loaded = load(KEYS.appSettings, {
      agencyName: "TECHINFIGO",
      defaultCurrency: "INR",
      leadsModule: {
        isEnabled: true,
        enableAutoReminders: true,
        enableNewItemNotifications: true,
        dataRetentionDays: 365,
      },
      security: { twoFactorEnabled: false, sessionTimeoutMinutes: 60 },
    });
    // One-time correction: this app shipped with a USD default, which hid every
    // INR invoice behind the Finance currency filter. Flip legacy saved settings
    // to INR once; after that the user's own choice in Settings is respected.
    if (!localStorage.getItem("crm_currency_migrated_inr")) {
      localStorage.setItem("crm_currency_migrated_inr", "1");
      if (loaded.defaultCurrency === "USD") {
        return { ...loaded, defaultCurrency: "INR" as const };
      }
    }
    return loaded;
  });

  // Detail View States
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);

  /**
   * Logins that clients filled through their private form link: copied into
   * that client's Credentials, then removed from the website. Checks on open,
   * when the app gets focus, and every minute.
   */
  const credInboxRef = useRef({ clients, setClients, addToast, selectedClient, setSelectedClient });
  credInboxRef.current = { clients, setClients, addToast, selectedClient, setSelectedClient };
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    let running = false;
    const pull = async () => {
      if (running || !auth.currentUser) return;
      running = true;
      try {
        const done = (await listCredRequests()).filter((r) => r.status === "submitted");
        for (const r of done) {
          const { clients, setClients, addToast, selectedClient, setSelectedClient } = credInboxRef.current;
          const c = clients.find((x) => x.id === r.clientId);
          if (!c) continue; // client not here (deleted / not loaded yet): leave it waiting
          const have = c.accessCredentials || [];
          const add = answersToCredentials(r).filter((n) => !have.some((o) => o.id === n.id));
          if (add.length) {
            const updated = { ...c, accessCredentials: [...have, ...add] };
            const next = clients.map((x) => (x.id === c.id ? updated : x));
            setClients(next, { type: "update", payload: { old: c, new: updated }, description: `Logins received from ${r.clientName}` });
            credInboxRef.current.clients = next;
            if (selectedClient?.id === c.id) setSelectedClient(updated);
            addToast({ title: "🔑 Logins received", description: `${r.clientName} filled ${add.length} item${add.length > 1 ? "s" : ""}. See their Credentials.` });
          }
          await removeCredRequest(r.id).catch(() => 0);
        }
      } catch {
        // offline or signed out: try again later
      } finally {
        running = false;
      }
    };
    const first = window.setTimeout(pull, 3000);
    const every = window.setInterval(pull, 60_000);
    window.addEventListener("focus", pull);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(every);
      window.removeEventListener("focus", pull);
    };
  }, []);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [activeModal, setActiveModal] = useState<{
    type: ModalType;
    props?: any;
  } | null>(null);
  const [activePanel, setActivePanel] = useState<{
    type: string;
    props?: any;
  } | null>(null);
  const [projectsDrawerConfig, setProjectsDrawerConfig] = useState<{
    clientId?: string;
    projectId?: string;
    mode?: "view" | "create";
  } | null>(null);

  // Navigation state for Audit module pre-filling
  const [auditPrefillData, setAuditPrefillData] = useState<any>(null);

  // --- URL Error Handling ---
  const [urlError, setUrlError] = useState<string | null>(null);
  useEffect(() => {
    window.addEventListener("error", (e: ErrorEvent) => {
      if (e.message && /Loading chunk [\d]+ failed/.test(e.message)) {
        setUrlError("A new version of the app is available. Please reload.");
      }
    });
  }, []);

  // --- Cross-Tab Sync ---
  useCrossTabSync({
    stateSetters: {
      leads: (val) =>
        setLeads(val, {
          type: "batch",
          description: "Synced from other tab",
          payload: {},
        }),
      clients: (val) =>
        setClients(val, {
          type: "batch",
          description: "Synced from other tab",
          payload: {},
        }),
      projects: (val) =>
        setProjects(val, {
          type: "batch",
          description: "Synced from other tab",
          payload: {},
        }),
      tasks: (val) =>
        setTasks(val, {
          type: "batch",
          description: "Synced from other tab",
          payload: {},
        }),
      invoices: setInvoices,
      expenses: setExpenses,
      teamMembers: setTeamMembers,
      audits: setAudits,
    },
    showToast: addToast,
  });

  // --- Diagnostics & Reminders ---
  const [catchUpTrigger, setCatchUpTrigger] = useState(0);
  const { isReminderOnCooldown } = useDiagnostics(() =>
    setCatchUpTrigger((p) => p + 1),
  );

  // Save effects (Standard)
  useEffect(() => save(KEYS.invoices, invoices), [invoices]);
  useEffect(() => save(KEYS.payments, payments), [payments]);
  useEffect(() => save(KEYS.opportunities, opportunities), [opportunities]);
  useEffect(() => save(KEYS.clientPlans, clientPlans), [clientPlans]);
  useEffect(() => save(KEYS.proposals, proposals), [proposals]);

  /**
   * Client portal: each client with access gets their own snapshot (calendar,
   * invoices, services, proposal link) a few seconds after anything changes.
   * Only changed snapshots are sent.
   */
  const portalSent = useRef<Record<string, string>>({});
  const portalData = useRef({ clients, clientPlans, invoices, payments, proposals, leads });
  portalData.current = { clients, clientPlans, invoices, payments, proposals, leads };
  const portalSnapshotFor = (clientId: string) => {
    const { clients, clientPlans, invoices, payments, proposals, leads } = portalData.current;
    const c = clients.find((x) => x.id === clientId);
    if (!c?.portal?.enabled) return null;
    const contact = (load(KEYS.proposalDefaults, {}) || {}) as { upiId?: string; name?: string; phone?: string };
    return buildSnapshot(c, clientPlans, invoices, payments, proposals, contact, leads);
  };
  const portalSyncNow = (clientId: string, force = true) => {
    const snap = portalSnapshotFor(clientId);
    if (!snap || !auth.currentUser) return;
    const key = JSON.stringify(snap);
    if (!force && portalSent.current[clientId] === key) return;
    portalSent.current[clientId] = key;
    syncPortal(clientId, snap).catch(() => {
      delete portalSent.current[clientId]; // try again next time
    });
  };
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const t = window.setTimeout(() => {
      portalData.current.clients.filter((c) => c.portal?.enabled).forEach((c) => portalSyncNow(c.id, false));
    }, 4000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clients, clientPlans, invoices, payments, proposals, leads]);

  /** Approvals and change requests clients made in their portal → the calendar. */
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    let running = false;
    const pull = async () => {
      if (running || !auth.currentUser || !portalData.current.clients.some((c) => c.portal?.enabled)) return;
      running = true;
      try {
        const actions = await pullPortalActions();
        if (actions.length) {
          const names = new Map(portalData.current.clients.map((c) => [c.id, c.companyName || c.name]));
          setClientPlans((prev) =>
            prev.map((p) => {
              let next = p;
              for (const a of actions.filter((x) => x.planId === p.id && x.clientId === p.clientId)) {
                next =
                  a.action === "approve"
                    ? { ...next, status: next.status === "Done" ? "Done" : "Approved", changeRequested: undefined, clientComment: a.comment || undefined, updatedAt: new Date().toISOString() }
                    : { ...next, changeRequested: true, clientComment: a.comment, updatedAt: new Date().toISOString() };
              }
              return next;
            }),
          );
          const leadActs = actions.filter((a) => a.leadId);
          if (leadActs.length) {
            const existingIds = new Set(portalData.current.leads.map((l) => l.id));
            // New leads the client added from their portal.
            const newLeads = leadActs
              .filter((a) => a.leadNew && !existingIds.has(a.leadId!))
              .map((a) => ({
                id: a.leadId!,
                name: a.leadName || "Lead",
                email: "",
                phone: a.leadPhone || undefined,
                address: a.leadAddress || undefined,
                clientId: a.clientId,
                source: "Client portal",
                status: "New Lead" as const,
                dateAdded: new Date().toISOString(),
                notes: a.leadNote || undefined,
                leadType: "General" as const,
                ...(a.leadDetails && Object.keys(a.leadDetails).length ? { details: a.leadDetails } : {}),
              }));
            const updatedLeads = portalData.current.leads.map((l) => {
              let next = l;
              for (const a of leadActs.filter((x) => !x.leadNew && x.leadId === l.id && x.clientId === l.clientId)) {
                // Client set the lead's priority (Hot/Warm/Cold) in the portal.
                if (typeof a.leadPriority === "string") {
                  const pr = a.leadPriority === "Hot" || a.leadPriority === "Warm" || a.leadPriority === "Cold" ? a.leadPriority : undefined;
                  next = { ...next, priority: pr };
                  continue;
                }
                // Client edited the lead's details in the portal.
                if (a.leadEdit) {
                  next = {
                    ...next,
                    ...(typeof a.leadName === "string" ? { name: a.leadName } : {}),
                    ...(typeof a.leadPhone === "string" ? { phone: a.leadPhone || undefined } : {}),
                    ...(typeof a.leadCompany === "string" ? { companyName: a.leadCompany || undefined } : {}),
                    ...(typeof a.leadAddress === "string" ? { address: a.leadAddress || undefined } : {}),
                    ...(typeof a.leadNote === "string" ? { notes: a.leadNote } : {}),
                    // Keep the portal details (e.g. appointment) on the lead too, merged
                    // so an edit never wipes a detail that wasn't part of this change.
                    ...(a.leadDetails && Object.keys(a.leadDetails).length
                      ? { details: { ...(next.details || {}), ...a.leadDetails } }
                      : {}),
                  };
                  continue;
                }
                if (a.leadStage) {
                  // Step 2: client sent a 5-stage id (new/contacted/interested/converted/lost).
                  // The CRM always understands it (no "unknown stage dropped"), and the
                  // newest change wins so a sync can never push a stale stage back.
                  const prevAt = next.clientStageAt || "";
                  const incomingAt = a.leadStageAt || new Date(a.at || Date.now()).toISOString();
                  if (!prevAt || incomingAt >= prevAt) {
                    const idToStatus: Record<string, typeof next.status> = { new: "New Lead", contacted: "Contacted", interested: "Negotiation", converted: "Closed Won", lost: "Closed Lost" };
                    next = {
                      ...next,
                      status: idToStatus[a.leadStage] || next.status,
                      clientStage: a.leadStage,
                      clientStageAt: incomingAt,
                      ...(a.leadLostReason ? { lostReason: a.leadLostReason } : {}),
                    };
                  }
                } else {
                  const validStages = ["New Lead", "Contacted", "Proposal Sent", "Negotiation", "Closed Won", "Closed Lost"];
                  const st = a.leadStatus && validStages.includes(a.leadStatus) ? a.leadStatus : next.status;
                  next = { ...next, status: st as typeof next.status };
                }
                next = { ...next, ...(a.leadNote ? { notes: a.leadNote } : {}), lastContactedDate: new Date().toISOString() };
                // Client set a next follow-up date from their portal.
                if (a.leadNextFollowUp) next = { ...next, nextFollowUpDateTime: a.leadNextFollowUp };
                // Client logged an activity (call / WhatsApp / visit) — mirror it into the lead's history.
                if (a.leadActivityNote) {
                  const typeMap: Record<string, "Call" | "Email" | "Meeting" | "Other"> = { Call: "Call", WhatsApp: "Call", Visit: "Meeting", Email: "Email", Meeting: "Meeting", Other: "Other" };
                  const item = {
                    id: `fu-portal-${a.id}`,
                    note: a.leadActivityNote,
                    timestamp: new Date(a.at || Date.now()).toISOString(),
                    followUpType: typeMap[a.leadActivityType || ""] || "Other",
                    ...(a.leadNextFollowUp ? { nextFollowUpDateTime: a.leadNextFollowUp } : {}),
                    addedByUserId: "portal",
                    addedByUserName: `${names.get(a.clientId) || "Client"} (portal)`,
                  };
                  next = {
                    ...next,
                    followUpHistory: [...(next.followUpHistory || []), item],
                    status: next.status === "New Lead" ? "Contacted" : next.status,
                    lastContactedDate: new Date().toISOString(),
                  };
                }
              }
              return next;
            });
            setLeads([...(newLeads as typeof updatedLeads), ...updatedLeads], { type: "batch", payload: null, description: "Client lead changes from portal" });
          }
          await ackPortalActions(actions.map((a) => a.id));
          // Only CONTENT-calendar approvals/change-requests trigger this toast.
          // Lead actions (logging a call, changing a stage, adding a lead) carry a
          // leadId and must never be mislabelled as a content "approval".
          const planActions = actions.filter((a) => !a.leadId);
          if (planActions.length > 0) {
            const ok = planActions.filter((a) => a.action === "approve").length;
            const ch = planActions.length - ok;
            const who = [...new Set(planActions.map((a) => names.get(a.clientId) || "A client"))].join(", ");
            addToast({ title: ok && !ch ? "✅ Client approved" : "✏️ Client feedback", description: `${who}: ${ok ? `${ok} approved` : ""}${ok && ch ? ", " : ""}${ch ? `${ch} change request${ch > 1 ? "s" : ""}` : ""}. See the Calendar.` });
          }
        }
      } catch {
        // offline or signed out: try again later
      } finally {
        running = false;
      }
    };
    const first = window.setTimeout(pull, 3500);
    const every = window.setInterval(pull, 60_000);
    window.addEventListener("focus", pull);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(every);
      window.removeEventListener("focus", pull);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => save(KEYS.expenses, expenses), [expenses]);
  useEffect(() => save(KEYS.emails, emails), [emails]);
  useEffect(() => save(KEYS.chatContacts, chatContacts), [chatContacts]);
  useEffect(() => save(KEYS.chatMessages, chatMessages), [chatMessages]);
  useEffect(() => save(KEYS.leaveRequests, leaveRequests), [leaveRequests]);
  useEffect(() => save(KEYS.customCalendarEvents, customCalendarEvents), [customCalendarEvents]);
  useEffect(
    () => save(KEYS.dailyAttendanceRecords, dailyAttendanceRecords),
    [dailyAttendanceRecords],
  );
  useEffect(() => save(KEYS.hrDocuments, hrDocuments), [hrDocuments]);
  useEffect(() => save(KEYS.payrollRecords, payrollRecords), [payrollRecords]);
  useEffect(
    () => save(KEYS.performanceReviews, performanceReviews),
    [performanceReviews],
  );
  useEffect(() => save(KEYS.customFields, customFields), [customFields]);
  useEffect(() => save(KEYS.auditRecords, auditRecords), [auditRecords]);
  useEffect(() => save(KEYS.trashedLeads, trashedLeads), [trashedLeads]);

  // Step 11B: Activity / Audit log — record who did what, when. Read-only history
  // shown in Settings → System Logs. Append-only, newest first, capped at 1000.
  const logActivity = useCallback((entry: { actionType: string; entityType: string; entityName?: string; entityId?: string; details: string }) => {
    setActivityHistory((prev) => [
      {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        userId: currentUser?.id || 'system',
        userName: currentUser?.name || 'System',
        actionType: entry.actionType,
        entityType: entry.entityType,
        entityId: entry.entityId,
        entityName: entry.entityName,
        timestamp: new Date().toISOString(),
        details: entry.details,
      },
      ...prev,
    ].slice(0, 1000));
  }, [currentUser]);

  // Step 11A: Trash actions — Restore brings a lead back (and un-tombstones it on
  // the client's portal); Delete forever removes only from Trash. No other data touched.
  const restoreTrashedLead = useCallback((leadId: string) => {
    const entry = trashedLeads.find((t) => t.lead.id === leadId);
    if (!entry) return;
    const lead = entry.lead;
    setLeads([lead, ...leads.filter((l) => l.id !== lead.id)], {
      type: "create",
      payload: lead,
      description: "Restored lead from Trash",
    });
    setTrashedLeads((prev) => prev.filter((t) => t.lead.id !== leadId));
    if (lead.clientId) {
      restorePortalLeads(lead.clientId, [lead.id]).catch(() => {});
      window.setTimeout(() => portalSyncNow(lead.clientId!), 400);
    }
    logActivity({ actionType: "RESTORE_LEAD", entityType: "Lead", entityId: lead.id, entityName: lead.name, details: `Restored lead "${lead.name}" from Trash` });
  }, [trashedLeads, leads, setLeads, logActivity]);

  const purgeTrashedLead = useCallback((leadId: string) => {
    const entry = trashedLeads.find((t) => t.lead.id === leadId);
    setTrashedLeads((prev) => prev.filter((t) => t.lead.id !== leadId));
    if (entry) logActivity({ actionType: "PURGE_LEAD", entityType: "Lead", entityId: entry.lead.id, entityName: entry.lead.name, details: `Permanently deleted lead "${entry.lead.name}"` });
  }, [trashedLeads, logActivity]);

  const emptyTrash = useCallback(() => {
    const n = trashedLeads.length;
    setTrashedLeads([]);
    if (n > 0) logActivity({ actionType: "EMPTY_TRASH", entityType: "Lead", details: `Emptied Trash — permanently deleted ${n} lead${n === 1 ? '' : 's'}` });
  }, [trashedLeads, logActivity]);

  useEffect(() => save(KEYS.teamMembers, teamMembers), [teamMembers]);
  useEffect(
    () => save(KEYS.roleDefinitions, roleDefinitions),
    [roleDefinitions],
  );
  useEffect(() => save(KEYS.emailTemplates, emailTemplates), [emailTemplates]);
  useEffect(() => save(KEYS.notifications, notifications), [notifications]);
  useEffect(() => save(KEYS.sops, sops), [sops]);
  useEffect(() => save(KEYS.audits, audits), [audits]);
  useEffect(() => save(KEYS.currentUser, currentUser), [currentUser]);
  useEffect(() => save(KEYS.appSettings, appSettings), [appSettings]);
  useEffect(
    () => save(KEYS.activityHistory, activityHistory),
    [activityHistory],
  );

  // --- H-b2: monthly auto-repeat of "bills to make" ---------------------------
  // Each month, every ACTIVE Monthly agreed service should get a fresh "bill to
  // make" reminder so no monthly bill is forgotten. Runs ONCE per app load and is
  // fully idempotent: a service is only repeated if its newest reminder's
  // `lastMonth` is older than the current month, and the new reminder stamps the
  // current month, so a second load does nothing. Behind an on/off flag
  // (appSettings.billing.autoMonthlyReminders, default ON). Only touches clients
  // that genuinely gain a reminder — nothing else is rewritten.
  const monthlyBillSweepDone = useRef(false);
  useEffect(() => {
    if (monthlyBillSweepDone.current) return;
    if (appSettings?.billing?.autoMonthlyReminders === false) return; // default ON
    if (!clients || clients.length === 0) return;
    monthlyBillSweepDone.current = true;
    const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
    const endOfThisMonth = (() => {
      const d = new Date();
      const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
      return new Date(last.getTime() - last.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    })();
    let changed = false;
    const next = clients.map((c) => {
      const services = (c.agreedServices || []).filter((s) => s.billingType === "Monthly" && !s.endDate);
      if (services.length === 0) return c;
      const reminders = c.billReminders || [];
      const toAdd: BillReminder[] = [];
      services.forEach((s) => {
        // Only repeat services that already have a month-tracked reminder (i.e. one
        // created when the service was started). Never invent history.
        const mine = reminders.filter((r) => r.serviceName === s.name && r.lastMonth);
        if (mine.length === 0) return;
        const newestMonth = mine.reduce((acc, r) => ((r.lastMonth || "") > acc ? r.lastMonth || "" : acc), "");
        if (newestMonth >= currentMonth) return; // already reminded this month
        toAdd.push({
          id: `br-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          serviceName: s.name,
          amount: s.cost,
          gst: getDocumentType(c) === "GST Invoice",
          billingType: "Monthly",
          dueDate: endOfThisMonth,
          createdAt: new Date().toISOString(),
          createdBy: "auto",
          status: "open",
          lastMonth: currentMonth,
        });
      });
      if (toAdd.length === 0) return c;
      changed = true;
      return { ...c, billReminders: [...reminders, ...toAdd] };
    });
    if (changed) {
      setClients(next, { type: "batch", payload: null, description: "Monthly bills to make generated" });
    }
  }, [clients, appSettings]);

  // Auth Handler
  const handleLogin = (email: string) => {
    const user = teamMembers.find((u) => u.email === email);
    if (user) {
      setCurrentUser(user);
      save(KEYS.lastUser, {
        email: user.email,
        name: user.name,
        profilePictureUrl: user.profilePictureUrl,
      });
      return true;
    }
    return false;
  };

  const handleLogout = () => {
    setCurrentUser(null);
    onSignOut?.();
  };

  const handleUpdateProfile = async (updatedData: Partial<TeamMember>, oldPassword?: string) => {
    if (currentUser) {
      const updatedUser = { ...currentUser, ...updatedData };
      setCurrentUser(updatedUser);
      setTeamMembers(prev => prev.map(m => m.id === currentUser.id ? updatedUser : m));
      save(KEYS.lastUser, {
        email: updatedUser.email,
        name: updatedUser.name,
        profilePictureUrl: updatedUser.profilePictureUrl
      });
      return true;
    }
    return false;
  };

  const handleUpdateProfilePicture = async (file: File) => {
    // Resize/compress to a small square avatar before saving. A raw phone photo
    // as base64 can be several MB — too big for the 1MB Firestore doc limit and
    // wasteful. We downscale to max 256px and re-encode as JPEG (~30-50KB).
    const resizeToAvatar = (f: File): Promise<string> =>
      new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('read failed'));
        reader.onloadend = () => {
          const img = new Image();
          img.onerror = () => reject(new Error('image decode failed'));
          img.onload = () => {
            const MAX = 256;
            let { width, height } = img;
            if (width > height) { if (width > MAX) { height = Math.round(height * MAX / width); width = MAX; } }
            else { if (height > MAX) { width = Math.round(width * MAX / height); height = MAX; } }
            const canvas = document.createElement('canvas');
            canvas.width = width; canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) { reject(new Error('no canvas ctx')); return; }
            ctx.drawImage(img, 0, 0, width, height);
            resolve(canvas.toDataURL('image/jpeg', 0.85));
          };
          img.src = reader.result as string;
        };
        reader.readAsDataURL(f);
      });

    try {
      const dataUrl = await resizeToAvatar(file);
      if (!currentUser) return false;
      const updatedUser = { ...currentUser, profilePictureUrl: dataUrl };
      setCurrentUser(updatedUser);
      setTeamMembers(prev => prev.map(m => m.id === currentUser.id ? updatedUser : m));
      save(KEYS.lastUser, {
        email: updatedUser.email,
        name: updatedUser.name,
        profilePictureUrl: updatedUser.profilePictureUrl
      });
      return true;
    } catch {
      return false;
    }
  };

  // Theme Handler
  const toggleTheme = () => {
    const newTheme = theme === "light" ? "dark" : "light";
    setTheme(newTheme);
    save(KEYS.theme, newTheme);
    document.documentElement.classList.toggle("dark", newTheme === "dark");
  };

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const hasPermission = (feature: FeatureKey, action: PermissionAction): boolean => {
    // Solo-owner / Admin always has full access.
    if (!currentUser) return false;
    if (currentUser.role === 'Admin') return true;

    const role = roleDefinitions.find(r => r.id === currentUser.roleId || r.name === currentUser.role);
    if (!role) return false; // fail closed: unknown role = no access, not full access

    const featurePerm = role.permissions.find(p => p.featureKey === feature);
    return Boolean(featurePerm?.currentPermissions?.[action]);
  };

  // Modal Manager Handlers
  const openModal = (type: ModalType, props?: any) => {
    setActiveModal({ type, props });
  };

  const closeModal = () => {
    setActiveModal(null);
  };

  const handleSelectClientForDetail = (client: Client) => {
    setSelectedClient(client);
    setCurrentView("CLIENT_DETAIL");
  };

  const handleClientDetailClose = () => {
    setSelectedClient(null);
    setCurrentView("CLIENTS");
  };

  const handleProjectDetailClose = () => {
    setSelectedProject(null);
  };

  const handleLeadDetailClose = () => {
    setSelectedLead(null);
  };

  const handleSaveFollowUp = (formData: any, leadId: string) => {
    const lead = leads.find((l) => l.id === leadId);
    if (!lead) return;

    const newLogItem = {
      ...formData,
      id: `f-${Date.now()}`,
      timestamp: new Date().toISOString(),
      addedByUserId: currentUser?.id || "system-user",
      addedByUserName: currentUser?.name || "System",
    };

    const updatedHistory = lead.followUpHistory
      ? [...lead.followUpHistory, newLogItem]
      : [newLogItem];
    const updatedLead = {
      ...lead,
      followUpHistory: updatedHistory,
      // Reflect the form's next follow-up on the lead itself so the list can sort
      // pending follow-ups to the top. Empty/undefined means "no next scheduled"
      // and the lead drops down.
      nextFollowUpDateTime: formData.nextFollowUpDateTime || undefined,
    };

    setLeads(
      leads.map((l) => (l.id === leadId ? updatedLead : l)),
      {
        type: "update",
        payload: { old: lead, new: updatedLead },
        description: `Logged Activity for "${lead.name}"`,
      },
    );

    // Update active sidebar detail view state to reflect the timeline entry instantly
    if (selectedLead && selectedLead.id === leadId) {
      setSelectedLead(updatedLead);
    }
  };

  const closePanel = () => {
    setActivePanel(null);
  };

  // Handler for direct Audit navigation from Leads
  const handleNavigateToAuditCreate = (data: {
    type: "Lead" | "Client";
    id: string;
    name: string;
  }) => {
    setAuditPrefillData(data);
    setCurrentView("AUDITS");
  };

  // Data Handlers (Modified to use Undo/Redo setters where applicable)
  /** Offer to start a project when a paying client has money in but no project yet. */
  const maybeOfferProject = (clientId: string | undefined, reason: string, clientOverride?: Client) => {
    if (!clientId) return;
    const c = clientOverride || clients.find((x) => x.id === clientId);
    if (!c || c.isInternal) return;
    if (projects.some((p) => p.clientId === clientId)) return;
    setStartPrompt({ clientId, reason });
  };

  const handleSaveClient = (client: Client) => {
    // New clients arrive from the form with an empty id — assign one here,
    // otherwise every new client shares id "" and overwrites the previous one.
    if (!client.id) {
      client = {
        ...client,
        id: `client-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        dateAdded: client.dateAdded || new Date().toISOString(),
      };
    }
    const exists = clients.find((c) => c.id === client.id);
    // H5: strip the transient reason the form attached; keep it to build the log entry.
    const docTypeChangeReason: string | undefined = (client as any).__docTypeChangeReason;
    if ("__docTypeChangeReason" in (client as any)) delete (client as any).__docTypeChangeReason;
    if (exists) {
      // H5: if the billing document type actually changed, add an append-only
      // billing-history entry (who / when / old -> new / reason). Nothing else changes.
      const oldType = getDocumentType(exists);
      const newType = getDocumentType(client);
      if (oldType !== newType) {
        const event: BillingEvent = {
          id: `be-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          at: new Date().toISOString(),
          by: currentUser?.name || "System",
          kind: "doc-type-changed",
          text: `${oldType} → ${newType}`,
          note: docTypeChangeReason || undefined,
          prevDocType: oldType,
        };
        client = { ...client, billingHistory: [...(client.billingHistory || []), event] };
      }
      setClients(
        clients.map((c) => (c.id === client.id ? client : c)),
        {
          type: "update",
          payload: { old: exists, new: client },
          description: `Updated client "${client.name}"`,
        },
      );
    } else {
      setClients([client, ...clients], {
        type: "create",
        payload: client,
        description: `Created client "${client.name}"`,
      });
    }
    if (selectedClient && selectedClient.id === client.id)
      setSelectedClient(client);
    closeModal();
    // Advance taken at onboarding (new client, or advance just added): time to start the work.
    if ((Number(client.advanceAmount) || 0) > 0 && !(Number(exists?.advanceAmount) || 0)) {
      maybeOfferProject(client.id, `Advance of ₹${Number(client.advanceAmount).toLocaleString("en-IN")} received.`, client);
    }
  };

  const handleRevertClientToLead = (leadId: string) => {
    const lead = leads.find((l) => l.id === leadId);
    if (!lead) return;

    const clientToRemove = clients.find((c) => c.convertedFromLeadId === leadId);
    if (clientToRemove) {
      setClients(
        clients.filter((c) => c.id !== clientToRemove.id),
        {
          type: "delete",
          payload: clientToRemove,
          description: `Backtracked client "${clientToRemove.name}" to Lead`,
        }
      );
    }

    setLeads(
      leads.map((l) => (l.id === leadId ? { ...l, status: "Negotiation" as LeadStatus } : l)),
      {
        type: "update",
        payload: { old: lead, new: { ...lead, status: "Negotiation" as LeadStatus } },
        description: `Backtracked client "${lead.name}" to Negotiation status`,
      }
    );

    if (selectedLead?.id === leadId) {
      setSelectedLead((prev) => (prev ? { ...prev, status: "Negotiation" as LeadStatus } : null));
    }
    if (selectedClient?.convertedFromLeadId === leadId) {
      setSelectedClient(null);
      if (currentView === "CLIENT_DETAIL") setCurrentView("CLIENTS");
    }
  };

  const handleSaveProject = (project: Project) => {
    const exists = projects.find((p) => p.id === project.id);
    const projectWithId = {
      ...project,
      id: project.id || `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };

    if (exists) {
      setProjects(
        projects.map((p) => (p.id === projectWithId.id ? projectWithId : p)),
        {
          type: "update",
          payload: { old: exists, new: projectWithId },
          description: `Updated project "${project.name}"`,
        },
      );
    } else {
      setProjects([projectWithId, ...projects], {
        type: "create",
        payload: projectWithId,
        description: `Created project "${project.name}"`,
      });
    }
    if (selectedProject && selectedProject.id === projectWithId.id)
      setSelectedProject(projectWithId);
    closeModal();
  };

  const handleSaveCampaign = (campaign: Campaign) => {
    setCampaigns((prev) => {
      const exists = prev.find((c) => c.id === campaign.id);
      if (exists) return prev.map((c) => (c.id === campaign.id ? campaign : c));
      return [campaign, ...prev];
    });
    closeModal();
  };

  const handleSaveInvoice = (invoice: Omit<Invoice, 'clientName' | 'invoiceNumber'> & { id?: string; invoiceNumber?: string; clientName?: string }) => {
    setInvoices((prev) => {
      const exists = prev.find((i) => i.id === invoice.id || (invoice.invoiceNumber && i.invoiceNumber === invoice.invoiceNumber));
      
      const invoiceClientName = invoice.clientName || clients.find(c => c.id === invoice.clientId)?.name || 'Unknown Client';
      
      let finalInvoiceNumber = invoice.invoiceNumber;
      if (!finalInvoiceNumber) {
        if (exists) {
          finalInvoiceNumber = exists.invoiceNumber;
        } else if (invoice.isOfficial === false) {
          // Non-official record (cash / non-GST client). Does NOT consume a
          // sequential number so the official GST sequence stays unbroken.
          let maxRec = 0;
          prev.forEach((i) => {
            if (typeof i.invoiceNumber === 'string' && i.invoiceNumber.startsWith('REC-')) {
              const seq = parseInt(i.invoiceNumber.slice(4), 10);
              if (!isNaN(seq) && seq > maxRec) maxRec = seq;
            }
          });
          finalInvoiceNumber = `REC-${String(maxRec + 1).padStart(3, '0')}`;
        } else {
          // Indian financial year: 1 Apr -> 31 Mar. Numbers reset each FY.
          // Format: "YYYY-YY/NNN" e.g. 2025-26/001.
          const now = new Date(invoice.issueDate || Date.now());
          const y = now.getFullYear();
          const fyStart = now.getMonth() >= 3 ? y : y - 1;
          const fyLabel = `${fyStart}-${String((fyStart + 1) % 100).padStart(2, '0')}`;
          const prefix = `${fyLabel}/`;

          let maxSeq = 0;
          prev.forEach((i) => {
            if (typeof i.invoiceNumber === 'string' && i.invoiceNumber.startsWith(prefix)) {
              const seq = parseInt(i.invoiceNumber.slice(prefix.length), 10);
              if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
            }
          });
          finalInvoiceNumber = `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
        }
      }

      const invoiceWithId: Invoice = {
        ...invoice,
        id: invoice.id || `inv-${Date.now()}`,
        invoiceNumber: finalInvoiceNumber,
        clientName: invoiceClientName,
      } as Invoice;

      if (exists) {
        return prev.map((i) => (i.id === exists.id ? invoiceWithId : i));
      }
      return [invoiceWithId, ...prev];
    });
    closeModal();
  };

  const handleDeleteInvoice = (invoiceId: string) => {
    setInvoices((prev) => prev.filter((i) => i.id !== invoiceId));
  };

  /**
   * Keeps invoice status in line with the money: invoices fully covered by
   * recorded payments/advances become Paid; ones that were auto-marked Paid
   * but are no longer covered (a payment was deleted) go back to Sent.
   */
  const syncPaidStatuses = (list: Invoice[], pays: Payment[]): Invoice[] => {
    const nowPaid = new Set(invoicesNowPaid(clients, list, pays));
    const stillCovered = new Set<string>();
    clients.forEach((c) =>
      clientAccount(c, list, pays).invoices.forEach((b) => {
        if (b.isPaid) stillCovered.add(b.invoice.id);
      }),
    );
    return list.map((i) => {
      if (nowPaid.has(i.id)) return { ...i, status: "Paid" as InvoiceStatus, paidBy: "payments" as const };
      if (i.status === "Paid" && i.paidBy === "payments" && !stillCovered.has(i.id))
        return { ...i, status: "Sent" as InvoiceStatus, paidBy: undefined };
      return i;
    });
  };

  // Once after the data loads: invoices that recorded money already covers become Paid
  // (fixes bills paid with advance + part payments before this was automatic).
  const paidSyncDone = useRef(false);
  useEffect(() => {
    if (paidSyncDone.current || clients.length === 0 || invoices.length === 0) return;
    paidSyncDone.current = true;
    const synced = syncPaidStatuses(invoices, payments);
    if (synced.some((inv, idx) => inv !== invoices[idx])) setInvoices(synced);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clients.length, invoices.length]);

  /**
   * Monthly services: on the first open of a new month, add that month's tasks
   * (and social post ideas) to every running monthly project. Ids are fixed per
   * project + month, so two devices opening the app never add them twice.
   */
  const monthlyRunDone = useRef(false);
  const latestRef = useRef({ projects, clients, clientPlans, teamMembers, setProjects });
  latestRef.current = { projects, clients, clientPlans, teamMembers, setProjects };
  useEffect(() => {
    // Wait a moment so saved data has fully loaded into the app first.
    const timer = window.setTimeout(() => {
    if (monthlyRunDone.current) return;
    monthlyRunDone.current = true;
    const { projects, clients, clientPlans, teamMembers, setProjects } = latestRef.current;
    const month = monthKey();
    const stopped = new Set(["Done", "Completed", "Cancelled", "On Hold"]);
    const newPlans: ClientPlanItem[] = [];
    let changed = 0;
    const next = projects.map((p) => {
      const rec = p.recurring;
      if (!rec || rec.lastMonth >= month || stopped.has(p.status)) return p;
      const client = clients.find((c) => c.id === p.clientId);
      if (!client) return p;
      const t = templateByKey(rec.template as TemplateKey);
      if (!t || !t.steps.length) return p;
      const start = `${month}-01`;
      const owner = teamMembers.find((m) => m.id === p.managerId);
      const work = buildTemplateWork(t, {
        projectId: p.id,
        projectName: p.name,
        startDay: start,
        assigneeId: owner?.id,
        assigneeName: owner?.name,
        idPrefix: `rec-${p.id}-${month}`,
        titlePrefix: `${monthLabel(month)}: `,
        monthlyOnly: true,
      });
      const haveTask = new Set((p.tasks || []).map((x) => x.id));
      const haveMs = new Set((p.milestones || []).map((x) => x.id));
      if (rec.template === "Social" && !clientPlans.some((cp) => cp.clientId === p.clientId && cp.date.startsWith(month))) {
        newPlans.push(...buildSocialPlans(p.clientId, start, `rec-${p.id}-${month}`));
      }
      changed++;
      return {
        ...p,
        tasks: [...(p.tasks || []), ...work.tasks.filter((x) => !haveTask.has(x.id))],
        milestones: [...(p.milestones || []), ...work.milestones.filter((x) => !haveMs.has(x.id))],
        dueDate: addDays(start, t.days),
        recurring: { ...rec, lastMonth: month },
        updatedAt: new Date().toISOString(),
      };
    });
    if (!changed) return;
    setProjects(next, { type: "batch", payload: null, description: `Added ${monthLabel(month)} tasks for monthly projects` });
    if (newPlans.length) setClientPlans((prev) => [...prev, ...newPlans.filter((np) => !prev.some((x) => x.id === np.id))]);
    addToast({ title: `${monthLabel(month)} work added`, description: `New month's tasks added to ${changed} monthly project${changed > 1 ? "s" : ""}.` });
    }, 1500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** The onboarding advance is written on a client's first invoice only, so it is never counted twice. */
  const advanceAlreadyBilled = (clientId: string, editingInvoiceId?: string) =>
    invoices.some((i) => i.clientId === clientId && i.id !== editingInvoiceId && (Number(i.advanceAmount) || 0) > 0);

  /** Money received on the client account, without picking an invoice. */
  const handleAddClientPayment = (
    clientId: string,
    data: { amount: number; date: string; method: PaymentMethod; notes?: string; forMonth?: string; forService?: string },
  ) => {
    const newPayment: Payment = {
      id: `payment-${Date.now()}`,
      invoiceId: "",
      clientId,
      amount: data.amount,
      paymentDate: new Date(data.date).toISOString(),
      paymentMethod: data.method,
      notes: data.notes,
      forMonth: data.forMonth || undefined,
      forService: data.forService || undefined,
    };
    const updated = [...payments, newPayment];
    setPayments(updated);
    setInvoices((prev) => syncPaidStatuses(prev, updated));
    addToast({ title: "Payment added", description: `₹${data.amount.toLocaleString("en-IN")} added to the client account.` });
    maybeOfferProject(clientId, `Payment of ₹${data.amount.toLocaleString("en-IN")} received.`);
  };

  const handleDeletePayment = (paymentId: string) => {
    const updated = payments.filter((p) => p.id !== paymentId);
    setPayments(updated);
    setInvoices((prev) => syncPaidStatuses(prev, updated));
  };

  const handleSaveOpportunity = (opp: Opportunity) => {
    setOpportunities((prev) => (prev.some((o) => o.id === opp.id) ? prev.map((o) => (o.id === opp.id ? opp : o)) : [opp, ...prev]));
  };
  const handleDeleteOpportunity = (id: string) => setOpportunities((prev) => prev.filter((o) => o.id !== id));
  const handleSavePlan = (item: ClientPlanItem) =>
    setClientPlans((prev) => (prev.some((p) => p.id === item.id) ? prev.map((p) => (p.id === item.id ? item : p)) : [...prev, item]));
  const handleDeletePlan = (id: string) => setClientPlans((prev) => prev.filter((p) => p.id !== id));

  const handleRecordPayment = (paymentData: PaymentFormData) => {
    const invoice = invoices.find((i) => i.id === paymentData.invoiceId);
    const newPayment: Payment = {
      id: `payment-${Date.now()}`,
      invoiceId: paymentData.invoiceId,
      amount: parseFloat(paymentData.amount),
      paymentDate: new Date(paymentData.paymentDate).toISOString(),
      paymentMethod: paymentData.paymentMethod,
      notes: paymentData.notes,
      forMonth: paymentData.forMonth || undefined,
      forService: paymentData.forService || undefined,
    };

    const updatedPayments = [...payments, newPayment];
    setPayments(updatedPayments);
    setInvoices((prev) => syncPaidStatuses(prev, updatedPayments));

    closeModal();
    addToast({
      title: "Payment Recorded",
      description: `Payment of ${newPayment.amount.toLocaleString()} recorded for invoice ${invoice?.invoiceNumber || ""}.`,
    });
    maybeOfferProject(invoice?.clientId, `Payment of ₹${newPayment.amount.toLocaleString("en-IN")} received.`);
  };

  /**
   * Opens an email draft for the given message.
   *
   * `mailto:` is unreliable here: Chrome silently does nothing when no protocol
   * handler is registered (the Gmail chooser appears but never opens), and long
   * bodies — which invoices always have — exceed the practical URL limit.
   * Gmail's web compose URL avoids both problems, so it is the default.
   */
  const openEmailDraft = (to: string, subject: string, body: string) => {
    const gmailUrl =
      `https://mail.google.com/mail/?view=cm&fs=1` +
      `&to=${encodeURIComponent(to)}` +
      `&su=${encodeURIComponent(subject)}` +
      `&body=${encodeURIComponent(body)}`;
    const win = window.open(gmailUrl, "_blank", "noopener,noreferrer");
    if (!win) {
      // Popup blocked — fall back to the OS default mail client.
      window.location.href =
        `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    }
  };

  const handleSendInvoice = (
    invoiceId: string,
    emailData: { subject: string; body: string },
  ) => {
    const invoice = invoices.find((i) => i.id === invoiceId);
    if (!invoice) return;
    const client = clients.find((c) => c.id === invoice.clientId);
    const recipientEmail = client?.email;
    if (!recipientEmail) {
      addToast({
        title: "Missing Email Address",
        description: "This client has no email address on file.",
      });
      return;
    }

    openEmailDraft(recipientEmail, emailData.subject, emailData.body);

    if (invoice.status !== "Paid") {
      setInvoices((prev) =>
        prev.map((i) =>
          i.id === invoiceId ? { ...i, status: "Sent" as InvoiceStatus } : i,
        ),
      );
    }

    const newEmail: EmailMessage = {
      id: `email-${Date.now()}`,
      senderName: currentUser?.name || "Unknown",
      senderEmail: currentUser?.email || "",
      recipientEmail,
      subject: emailData.subject,
      body: emailData.body,
      timestamp: new Date().toISOString(),
      folder: "sent",
      isRead: true,
    };
    setEmails((prev) => [newEmail, ...prev]);

    closeModal();
    addToast({
      title: "Opening your email app",
      description: "Review and hit send there to deliver the invoice.",
    });
  };

  const handleSendProposal = (
    proposal: Proposal,
    emailData: { subject: string; body: string; to: string },
  ) => {
    if (!emailData.to) {
      addToast({
        title: "Missing Email Address",
        description: "This client has no email address on file.",
      });
      return;
    }

    openEmailDraft(emailData.to, emailData.subject, emailData.body);

    setProposals((prev) =>
      prev.map((p) =>
        p.id === proposal.id
          ? {
              ...p,
              status: "SentToClient" as ProposalStatus,
              lastUpdatedDate: new Date().toISOString(),
            }
          : p,
      ),
    );

    const newEmail: EmailMessage = {
      id: `email-${Date.now()}`,
      senderName: currentUser?.name || "Unknown",
      senderEmail: currentUser?.email || "",
      recipientEmail: emailData.to,
      subject: emailData.subject,
      body: emailData.body,
      timestamp: new Date().toISOString(),
      folder: "sent",
      isRead: true,
    };
    setEmails((prev) => [newEmail, ...prev]);

    closeModal();
    addToast({
      title: "Opening your email app",
      description: "Review and hit send there to deliver the proposal.",
    });
  };

  const handleSendAuditReport = (lead: Lead, auditRecord: AuditRecord) => {
    const recipientEmail = lead?.email;
    if (!recipientEmail) {
      addToast({
        title: "Missing Email Address",
        description: "No email address is on file for this contact.",
      });
      return;
    }

    const scoreText =
      auditRecord.aiOverallScore !== undefined
        ? `${auditRecord.aiOverallScore}/100`
        : "N/A";
    const summaryText =
      auditRecord.overallSummary || "No executive summary provided.";
    const subject = `Marketing Audit Report for ${lead.name}`;
    const body = `Hi ${lead.name},\n\nPlease find a summary of your marketing audit below.\n\nOverall Score: ${scoreText}\n\nExecutive Summary:\n${summaryText}\n\nBest regards,\n${currentUser?.name || "The Team"}`;

    openEmailDraft(recipientEmail, subject, body);

    const newEmail: EmailMessage = {
      id: `email-${Date.now()}`,
      senderName: currentUser?.name || "Unknown",
      senderEmail: currentUser?.email || "",
      recipientEmail,
      subject,
      body,
      timestamp: new Date().toISOString(),
      folder: "sent",
      isRead: true,
    };
    setEmails((prev) => [newEmail, ...prev]);

    closeModal();
    addToast({
      title: "Opening your email app",
      description: "Review and hit send there to deliver the audit report.",
    });
  };

  const handleProcessRecurringInvoices = () => {
    const today = new Date();
    
    // Helper to calculate same day
    const sameDay = (d1: string | Date, d2: string | Date) => {
      return new Date(d1).toDateString() === new Date(d2).toDateString();
    };

    // Helper to get matching occurrence dates for a recurring invoice
    const getNextOccurrences = (invoice: Invoice, referenceDate: Date): Date[] => {
      if (!invoice.isRecurring || !invoice.issueDate || !invoice.recurrenceFrequency) {
        return [];
      }
      
      const occurrences: Date[] = [];
      const origDate = new Date(invoice.issueDate);
      const endDate = invoice.recurrenceEndDate ? new Date(invoice.recurrenceEndDate) : null;
      
      let current = new Date(origDate);
      let cycle = 1;
      const maxIterations = 200; // safety ceiling
      
      while (cycle < maxIterations) {
        if (invoice.recurrenceFrequency === 'Weekly') {
          current.setDate(current.getDate() + 7);
        } else if (invoice.recurrenceFrequency === 'Monthly') {
          current.setMonth(current.getMonth() + 1);
        } else if (invoice.recurrenceFrequency === 'Quarterly') {
          current.setMonth(current.getMonth() + 3);
        } else if (invoice.recurrenceFrequency === 'Yearly') {
          current.setFullYear(current.getFullYear() + 1);
        } else {
          break;
        }
        
        if (current > referenceDate) {
          break;
        }
        if (endDate && current > endDate) {
          break;
        }
        
        occurrences.push(new Date(current));
        cycle++;
      }
      
      return occurrences;
    };

    // 1. Identify all pending generations
    const pendingGenerations: {
      parentInvoice: Invoice;
      occurrenceDate: Date;
    }[] = [];

    invoices.forEach((parent) => {
      if (parent.isRecurring) {
        const occurrences = getNextOccurrences(parent, today);
        occurrences.forEach((occDate) => {
          const alreadyCreated = invoices.some((child) => 
            child.parentInvoiceId === parent.id && 
            child.parentOccurrenceDate && 
            sameDay(child.parentOccurrenceDate, occDate)
          );
          if (!alreadyCreated) {
            pendingGenerations.push({
              parentInvoice: parent,
              occurrenceDate: occDate,
            });
          }
        });
      }
    });

    if (pendingGenerations.length === 0) {
      openModal("CONFIRMATION", {
        title: "All Recurring Invoices Up-to-Date",
        message: (
          <p className="text-slate-600 dark:text-slate-300">
            No new invoices need processing for the current cycle. All recurrences are already generated and up to date.
          </p>
        ),
        confirmLabel: "OK",
        cancelLabel: "Close",
        variant: "info",
        onConfirm: () => {},
      });
      return;
    }

    // Generate financial-year-based next numbers for each pending invoice,
    // matching the manual scheme "YYYY-YY/NNN" (resets each FY).
    const fyLabelFor = (d: Date) => {
      const y = d.getFullYear();
      const fyStart = d.getMonth() >= 3 ? y : y - 1;
      return `${fyStart}-${String((fyStart + 1) % 100).padStart(2, '0')}`;
    };

    const seqSoFar: Record<string, number> = {};
    let recSoFar = 0;
    invoices.forEach((i) => {
      const m = typeof i.invoiceNumber === 'string' && i.invoiceNumber.match(/^(\d{4}-\d{2})\/(\d+)$/);
      if (m) {
        const seq = parseInt(m[2], 10);
        if (!seqSoFar[m[1]] || seq > seqSoFar[m[1]]) seqSoFar[m[1]] = seq;
      }
      const r = typeof i.invoiceNumber === 'string' && i.invoiceNumber.match(/^REC-(\d+)$/);
      if (r) {
        const seq = parseInt(r[1], 10);
        if (seq > recSoFar) recSoFar = seq;
      }
    });

    // Each child is issued on its own occurrence date, so a batch spanning
    // 31 Mar -> 1 Apr correctly splits across two financial years.
    // A non-official parent (cash / non-GST client) spawns non-official
    // children, so they never eat into the official GST sequence.
    // H1: the child's GST/number follow the client's CURRENT Document type, not the
    // parent invoice's old copy (a client who stopped GST gets REC children now).
    const childBillFor = (gen: typeof pendingGenerations[number]) => {
      const client = clients.find((c) => c.id === gen.parentInvoice.clientId);
      return client ? invoiceBillingDefaults(getDocumentType(client)) : { taxRate: gen.parentInvoice.taxRate ?? 18, isOfficial: gen.parentInvoice.isOfficial !== false };
    };
    const nextInvoiceNumbers = pendingGenerations.map((gen) => {
      if (childBillFor(gen).isOfficial === false) {
        recSoFar += 1;
        return `REC-${String(recSoFar).padStart(3, '0')}`;
      }
      const fy = fyLabelFor(gen.occurrenceDate || new Date());
      seqSoFar[fy] = (seqSoFar[fy] || 0) + 1;
      return `${fy}/${String(seqSoFar[fy]).padStart(3, '0')}`;
    });

    const formatCurrency = (amount: number) => {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: appSettings?.defaultCurrency || 'INR',
      }).format(amount);
    };

    // Construct detailed modal display message
    const message = (
      <div className="space-y-4">
        <p className="font-medium text-slate-700 dark:text-slate-200">
          We found <strong className="text-blue-600 dark:text-blue-400">{pendingGenerations.length}</strong> new invoice(s) due to be generated:
        </p>
        <div className="max-h-60 overflow-y-auto space-y-3 border border-slate-200 dark:border-slate-700 rounded-md p-3 divide-y divide-slate-100 dark:divide-slate-800 bg-slate-50/50 dark:bg-slate-900/30">
          {pendingGenerations.map((gen, idx) => {
            const nextNum = nextInvoiceNumbers[idx];
            // Calculate parent total
            const subTotal = gen.parentInvoice.items.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);
            let discount = 0;
            if (gen.parentInvoice.discountType === 'Percentage' && gen.parentInvoice.discountValue) {
              discount = subTotal * (gen.parentInvoice.discountValue / 100);
            } else if (gen.parentInvoice.discountType === 'Fixed' && gen.parentInvoice.discountValue) {
              discount = gen.parentInvoice.discountValue;
            }
            const afterDiscount = Math.max(0, subTotal - discount);
            const tax = gen.parentInvoice.taxRate ? afterDiscount * (gen.parentInvoice.taxRate / 100) : 0;
            const grandTotal = afterDiscount + tax;

            return (
              <div key={idx} className="pt-3 first:pt-0 flex justify-between items-start text-xs text-slate-600 dark:text-slate-400">
                <div className="space-y-1">
                  <div className="font-semibold text-slate-800 dark:text-slate-200 text-sm">
                    {nextNum} <span className="font-normal text-slate-500 text-xs">(From template {gen.parentInvoice.invoiceNumber})</span>
                  </div>
                  <div>Client: <strong className="text-slate-700 dark:text-slate-300">{gen.parentInvoice.clientName || 'Unknown Client'}</strong></div>
                  <div>Frequency: <span className="px-1.5 py-0.5 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 rounded-full font-medium">{gen.parentInvoice.recurrenceFrequency}</span></div>
                </div>
                <div className="text-right space-y-1">
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                   Due Issue: {gen.occurrenceDate.toLocaleDateString()}
                  </div>
                  <div className="text-emerald-600 dark:text-emerald-400 font-bold">
                    Amount: {formatCurrency(grandTotal)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <p className="text-slate-500 dark:text-slate-400 text-xs leading-relaxed">
          The system will copy all line items, client specs, taxation, and payment terms of the templates. Each new invoice will be spawned in <strong className="text-slate-700 dark:text-slate-300">"Draft"</strong> status ready for review.
        </p>
      </div>
    );

    openModal("CONFIRMATION", {
      title: "Process Recurring Invoices",
      message: message,
      confirmLabel: "Generate Invoices",
      cancelLabel: "Cancel",
      variant: "info",
      onConfirm: () => {
        // Execute generation
        const newInvoices: Invoice[] = pendingGenerations.map((gen, idx) => {
          const nextNum = nextInvoiceNumbers[idx];
          
          const origIssue = new Date(gen.parentInvoice.issueDate);
          const origDue = new Date(gen.parentInvoice.dueDate);
          const diffMs = origDue.getTime() - origIssue.getTime();
          const nextDue = new Date(gen.occurrenceDate.getTime() + (diffMs > 0 ? diffMs : 14 * 86400000));

          // Per-line recurring: if any line is flagged recurring, the child carries
          // ONLY those lines (e.g. monthly social media, not the one-time website).
          // If no line is flagged (older invoices), fall back to carrying all lines.
          const recurringLines = gen.parentInvoice.items.filter((it) => it.isRecurring);
          const childItems = recurringLines.length > 0 ? recurringLines : gen.parentInvoice.items;

          const childBill = childBillFor(gen);
          const childClient = clients.find((c) => c.id === gen.parentInvoice.clientId);
          return {
            ...gen.parentInvoice,
            id: `inv-rec-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 4)}`,
            invoiceNumber: nextNum,
            items: childItems.map((it) => ({ ...it, id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` })),
            // H1: GST / official follow the client's current Document type each cycle.
            taxRate: childBill.taxRate,
            isOfficial: childBill.isOfficial,
            documentTypeUsed: childClient ? getDocumentType(childClient) : gen.parentInvoice.documentTypeUsed,
            advanceAmount: 0, // advance was a one-time thing on the first invoice
            issueDate: gen.occurrenceDate.toISOString(),
            dueDate: nextDue.toISOString(),
            status: "Draft", // Create in Draft status
            isRecurring: false, // Child shouldn't itself act as a recurring parent
            parentInvoiceId: gen.parentInvoice.id,
            parentOccurrenceDate: gen.occurrenceDate.toISOString(),
            activityLog: [
              {
                timestamp: new Date().toISOString(),
                action: `Automatically generated from recurring parent ${gen.parentInvoice.invoiceNumber}`,
                actorName: "System",
              },
            ],
          };
        });

        setInvoices((prev) => [...newInvoices, ...prev]);

        addToast({
          title: "Processing Successful",
          description: `Successfully processed and created ${newInvoices.length} recurring invoice(s).`,
        });
      },
    });
  };

  const handleSaveExpense = (expense: Expense) => {
    setExpenses((prev) => {
      const exists = prev.find((e) => e.id === expense.id);
      const expenseWithId = {
        ...expense,
        id: expense.id || `exp-${Date.now()}`,
      };

      if (exists)
        return prev.map((e) => (e.id === expenseWithId.id ? expenseWithId : e));
      return [...prev, expenseWithId];
    });
    closeModal();
  };

  const handleDeleteExpense = (expenseId: string) => {
    setExpenses((prev) => prev.filter((e) => e.id !== expenseId));
  };

  const handleSaveAudit = (audit: MarketingAuditRequest) => {
    setMarketingAudits((prev) => {
      const exists = prev.find((a) => a.id === audit.id);
      if (exists) return prev.map((a) => (a.id === audit.id ? audit : a));
      return [audit, ...prev];
    });
    closeModal();
  };

  const handleSaveAuditRecord = (auditData: AuditRecord, leadId: string) => {
    setAuditRecords((prev) => {
      const exists = prev.find((a) => a.id === auditData.id);
      if (exists)
        return prev.map((a) => (a.id === auditData.id ? auditData : a));
      return [auditData, ...prev];
    });
    // Update lead with auditRecordId
    const lead = leads.find((l) => l.id === leadId);
    if (lead) {
      const updatedLead = {
        ...lead,
        auditRecordId: auditData.id,
        status: "Audit Complete" as const,
      };
      setLeads(
        leads.map((l) => (l.id === leadId ? updatedLead : l)),
        {
          type: "update",
          payload: { old: lead, new: updatedLead },
          description: `Updated lead status to Audit Complete`,
        },
      );
    }
    closeModal();
  };

  const handleSaveTask = (task: Task) => {
    if (currentUid) saveTaskToCloud(currentUid, task);
    const exists = tasks.find((t) => t.id === task.id);
    if (exists) {
      setTasks(
        tasks.map((t) => (t.id === task.id ? task : t)),
        {
          type: "update",
          payload: { old: exists, new: task },
          description: `Updated task "${task.title}"`,
        },
      );
    } else {
      setTasks([task, ...tasks], {
        type: "create",
        payload: task,
        description: `Created task "${task.title}"`,
      });
    }

    // Keep project task lists in step: put the task in its project and take it
    // out of any other project it used to belong to (moving between projects).
    const touched = projects.some((p) => p.id === task.projectId || p.tasks.some((t) => t.id === task.id));
    if (touched) {
      const nextProjects = projects.map((p) => {
        const has = p.tasks.some((t) => t.id === task.id);
        if (p.id === task.projectId) {
          return { ...p, tasks: has ? p.tasks.map((t) => (t.id === task.id ? task : t)) : [...p.tasks, task] };
        }
        return has ? { ...p, tasks: p.tasks.filter((t) => t.id !== task.id) } : p;
      });
      setProjects(nextProjects, {
        type: "update",
        payload: { old: projects, new: nextProjects },
        description: `Updated project tasks`,
      });
      if (selectedProject) {
        const sp = nextProjects.find((p) => p.id === selectedProject.id);
        if (sp) setSelectedProject(sp);
      }
    }
    closeModal();
  };

  const handleBatchUpdateProjects = (updatedProjects: Project[]) => {
    setProjects(updatedProjects, {
      type: "batch",
      payload: {},
      description: "Batch updated projects",
    });
  };

  const handleSendMessage = (contactId: string, text: string) => {
    const newMessage: ChatMessage = {
      id: `msg-${Date.now()}`,
      contactId,
      senderId: "me",
      text,
      timestamp: new Date().toISOString(),
      status: "sent",
    };
    setChatMessages((prev) => [...prev, newMessage]);
    setChatContacts((prev) =>
      prev.map((c) =>
        c.id === contactId
          ? {
              ...c,
              lastMessage: text,
              lastMessageTimestamp: newMessage.timestamp,
            }
          : c,
      ),
    );
  };

  const handleSaveEmail = async (
    emailData: Partial<EmailMessage>,
    action: "send" | "draft",
  ) => {
    const newEmail: EmailMessage = {
      ...emailData,
      id: emailData.id || `email-${Date.now()}`,
      senderName: currentUser?.name || "Unknown",
      timestamp: new Date().toISOString(),
      folder: action === "send" ? "sent" : "drafts",
      isRead: true,
    } as EmailMessage;
    setEmails((prev) => [newEmail, ...prev]);
    return true;
  };

  const handleSaveLeaveRequest = (request: LeaveRequest) => {
    setLeaveRequests((prev) => {
      const exists = prev.find((r) => r.id === request.id);
      if (exists) return prev.map((r) => (r.id === request.id ? request : r));
      return [request, ...prev];
    });
    closeModal();
  };

  const handleDeleteTeamMemberHR = (memberId: string) => {
    const member = teamMembers.find((m) => m.id === memberId);
    setTeamMembers((prev) => prev.filter((m) => m.id !== memberId));
    addToast({
      title: "HR Record Deleted",
      description: `${member?.name || "The team member"}'s HR record has been removed.`,
    });
  };

  const handleUpdateLeaveStatus = (
    requestId: string,
    status: LeaveRequestStatus,
    adminNotes?: string,
  ) => {
    setLeaveRequests((prev) =>
      prev.map((req) =>
        req.id === requestId
          ? {
              ...req,
              status,
              adminNotes,
              reviewedByUserId: currentUser?.id,
              reviewedDate: new Date().toISOString(),
            }
          : req,
      ),
    );
    addToast({
      title: `Leave ${status}`,
      description: `The leave request has been ${status.toLowerCase()}.`,
    });
  };

  const handleCancelLeaveRequest = (requestId: string) => {
    setLeaveRequests((prev) =>
      prev.map((req) =>
        req.id === requestId
          ? { ...req, status: "CancelledByEmployee" as LeaveRequestStatus }
          : req,
      ),
    );
    addToast({
      title: "Leave Cancelled",
      description: "Your leave request has been cancelled.",
    });
  };

  const handleScheduleExitInterview = (
    employeeId: string,
    dateTime: string,
    notes: string,
  ) => {
    const member = teamMembers.find((m) => m.id === employeeId);
    setTeamMembers((prev) =>
      prev.map((m) =>
        m.id === employeeId
          ? { ...m, exitInterviewScheduledAt: dateTime, exitInterviewNotes: notes }
          : m,
      ),
    );
    addToast({
      title: "Exit Interview Scheduled",
      description: `Scheduled for ${member?.name || "the employee"} on ${new Date(dateTime).toLocaleString()}.`,
    });
  };

  const handleRunBulkPayroll = (monthYear: string) => {
    const activeMembers = teamMembers.filter((m) => m.hrStatus === "Active");
    const membersNeedingPayroll = activeMembers.filter(
      (member) =>
        !payrollRecords.some(
          (r) => r.employeeId === member.id && r.monthYear === monthYear,
        ),
    );
    if (membersNeedingPayroll.length === 0) {
      addToast({
        title: "Bulk Payroll",
        description:
          "All active employees already have payroll records for this period.",
      });
      return;
    }
    const newRecords: PayrollRecord[] = membersNeedingPayroll.map((member) => {
      const baseSalary = member.monthlySalary || 0;
      return {
        id: `payroll-${member.id}-${monthYear}`,
        employeeId: member.id,
        monthYear,
        baseSalary,
        bonuses: 0,
        deductions: 0,
        netSalary: baseSalary,
        status: "Pending",
      };
    });
    setPayrollRecords((prev) => [...prev, ...newRecords]);
    addToast({
      title: "Bulk Payroll Generated",
      description: `Generated payroll for ${newRecords.length} employee(s).`,
    });
  };

  const handleSaveHRDocument = (
    docData: Omit<HRDocument, "id" | "uploadedByUserId" | "uploadedByUserName">,
  ) => {
    const newDoc: HRDocument = {
      ...docData,
      id: `hrdoc-${Date.now()}`,
      uploadedByUserId: currentUser?.id || "",
      uploadedByUserName: currentUser?.name || "",
    };
    setHrDocuments((prev) => [...prev, newDoc]);
    closeModal();
  };

  const handleSavePerformanceReview = (review: PerformanceReview) => {
    setPerformanceReviews((prev) => {
      const exists = prev.find((r) => r.id === review.id);
      if (exists) return prev.map((r) => (r.id === review.id ? review : r));
      return [review, ...prev];
    });
    closeModal();
  };

  const handleSaveProposal = (proposalData: Partial<Proposal>) => {
    // A proposal's `clientId` may point at either a Client or a Lead.
    const recipientName =
      clients.find((c) => c.id === proposalData.clientId)?.name ||
      leads.find((l) => l.id === proposalData.clientId)?.name ||
      undefined;

    setProposals((prev) => {
      if (proposalData.id) {
        return prev.map((p) =>
          p.id === proposalData.id
            ? ({
                ...p,
                ...proposalData,
                clientName: recipientName ?? p.clientName,
                status: proposalData.status || p.status || "Draft",
                lastUpdatedDate: new Date().toISOString(),
              } as Proposal)
            : p,
        );
      }
      return [
        ...prev,
        {
          ...proposalData,
          clientName: recipientName,
          status: proposalData.status || "Draft",
          id: `prop-${Date.now()}`,
          proposalNumber: `PROP-${Date.now()}`,
          version: 1,
          generatedDate: new Date().toISOString(),
          lastUpdatedDate: new Date().toISOString(),
        } as Proposal,
      ];
    });
    closeModal();
    if (activePanel?.type === "CREATE_PROPOSAL") closePanel();
  };

  /** Builder proposals (fixed design): insert or update by id, modal stays as the builder decides. */
  const handleUpsertProposal = (p: Proposal) =>
    setProposals((prev) => (prev.some((x) => x.id === p.id) ? prev.map((x) => (x.id === p.id ? p : x)) : [...prev, p]));
  const nextProposalNumber = () => {
    const year = new Date().getFullYear();
    const used = proposals.filter((p) => p.proposalNumber?.startsWith(`TIG-P-${year}-`)).length;
    return `TIG-P-${year}-${String(used + 1).padStart(3, "0")}`;
  };

  const handleSaveSOP = (sop: SOP) => {
    setSops((prev) => {
      const exists = prev.find((s) => s.id === sop.id);
      if (exists) return prev.map((s) => (s.id === sop.id ? sop : s));
      return [sop, ...prev];
    });
    closeModal();
  };

  const handleDeleteSOP = (sopId: string) => {
    setSops((prev) => prev.filter((s) => s.id !== sopId));
  };

  const handleSaveNewAudit = (audit: Audit) => {
    setAudits((prev) => {
      const exists = prev.find((a) => a.id === audit.id);
      if (exists) return prev.map((a) => (a.id === audit.id ? audit : a));
      return [audit, ...prev];
    });
  };

  const handleDeleteAudit = (auditId: string) => {
    setAudits((prev) => prev.filter((a) => a.id !== auditId));
  };

  const handleSaveCustomField = (field: CustomField) => {
    setCustomFields((prev) => {
      const exists = prev.find((f) => f.id === field.id);
      if (exists) return prev.map((f) => (f.id === field.id ? field : f));
      return [...prev, { ...field, id: `cf-${Date.now()}` }];
    });
    closeModal();
  };

  const handleDeleteCustomField = (fieldId: string) => {
    setCustomFields((prev) => prev.filter((f) => f.id !== fieldId));
  };

  const handleToast = (options: ToastData) => {
    addToast(options);
  };

  const handleExportData = () => {
    const dataToExport: Omit<BackupData, "version"> = {
      appSettings,
      clients,
      invoices,
      leads,
      projects,
      tasks,
      teamMembers,
      expenses,
      payments,
      activityHistory,
      auditRecords,
      marketingAudits,
      proposals,
      clientDocuments,
      onboardingKickoffData,
      campaigns,
      integrationPlatforms: [],
      emails,
      chatContacts,
      chatMessages,
      leaveRequests,
      dailyAttendanceRecords,
      performanceReviews,
      hrDocuments,
      payrollRecords,
      roleDefinitions,
      apiKeys: [],
      webhooks: [],
      emailTemplates: [],
      customFields,
      timeLogs: [],
      savedViews: [],
      notifications,
      sops,
      audits,
    };
    const jsonString = exportData(dataToExport);
    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `crm_backup_${new Date().toISOString()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    // Step 11C: remember when the last backup was taken + log it.
    try { localStorage.setItem(KEYS.lastBackupAt, String(Date.now())); } catch { /* ignore */ }
    setLastBackupAt(Date.now());
    logActivity({ actionType: "BACKUP", entityType: "System", details: "Downloaded a full data backup" });
  };

  const handleImportData = (jsonString: string) => {
    const result = validateBackupFile(jsonString);
    if ("error" in result) {
      alert(result.error);
      return;
    }
    openModal("IMPORT_CONFIRMATION", {
      summary: result.summary,
      onConfirmImport: (mode: "replace" | "merge") => {
        const currentData: Omit<BackupData, "version"> = {
          appSettings,
          clients,
          invoices,
          leads,
          projects,
          tasks,
          teamMembers,
          expenses,
          payments,
          activityHistory,
          auditRecords,
          marketingAudits,
          proposals,
          clientDocuments,
          onboardingKickoffData,
          campaigns,
          integrationPlatforms: [],
          emails,
          chatContacts,
          chatMessages,
          leaveRequests,
          dailyAttendanceRecords,
          performanceReviews,
          hrDocuments,
          payrollRecords,
          roleDefinitions,
          apiKeys: [],
          webhooks: [],
          emailTemplates: [],
          customFields,
          timeLogs: [],
          savedViews: [],
          notifications,
          sops,
          audits,
        };
        const newData = processImportData(
          result.summary.data,
          currentData,
          mode,
        );

        if (newData.appSettings) setAppSettings(newData.appSettings);
        if (newData.clients)
          setClients(newData.clients, {
            type: "batch",
            payload: {},
            description: "Imported Clients",
          });
        if (newData.invoices) setInvoices(newData.invoices);
        if (newData.payments) setPayments(newData.payments);
        if (newData.leads)
          setLeads(newData.leads, {
            type: "batch",
            payload: {},
            description: "Imported Leads",
          });
        if (newData.projects)
          setProjects(newData.projects, {
            type: "batch",
            payload: {},
            description: "Imported Projects",
          });
        if (newData.tasks)
          setTasks(newData.tasks, {
            type: "batch",
            payload: {},
            description: "Imported Tasks",
          });
        if (newData.teamMembers) setTeamMembers(newData.teamMembers);
        if (newData.expenses) setExpenses(newData.expenses);
        if (newData.marketingAudits)
          setMarketingAudits(newData.marketingAudits);
        if (newData.auditRecords) setAuditRecords(newData.auditRecords);
        if (newData.proposals) setProposals(newData.proposals);
        if (newData.clientDocuments)
          setClientDocuments(newData.clientDocuments);
        if (newData.onboardingKickoffData)
          setOnboardingKickoffData(newData.onboardingKickoffData);
        if (newData.campaigns) setCampaigns(newData.campaigns);
        if (newData.emails) setEmails(newData.emails);
        if (newData.chatContacts) setChatContacts(newData.chatContacts);
        if (newData.chatMessages) setChatMessages(newData.chatMessages);
        if (newData.leaveRequests) setLeaveRequests(newData.leaveRequests);
        if (newData.dailyAttendanceRecords)
          setDailyAttendanceRecords(newData.dailyAttendanceRecords);
        if (newData.hrDocuments) setHrDocuments(newData.hrDocuments);
        if (newData.payrollRecords) setPayrollRecords(newData.payrollRecords);
        if (newData.performanceReviews)
          setPerformanceReviews(newData.performanceReviews);
        if (newData.roleDefinitions)
          setRoleDefinitions(newData.roleDefinitions);
        if (newData.customFields) setCustomFields(newData.customFields);
        if (newData.notifications) setNotifications(newData.notifications);
        if (newData.sops) setSops(newData.sops);
        if (newData.audits) setAudits(newData.audits);

        closeModal();
        addToast({
          title: "Import Successful",
          description: `Data imported successfully in ${mode} mode.`,
        });
      },
    });
  };

  // --- Computed Data for Views ---
  const allTasks = useMemo(
    () => getAllTasks(projects, tasks, teamMembers, leads, clients),
    [projects, tasks, teamMembers, leads, clients],
  );

  // --- Reminder System Hook ---
  useReminders({
    tasks: allTasks,
    updateTask: (taskId, updates) => {
      // Helper to find if task is project or global and update accordingly
      const projectTask = projects
        .flatMap((p) => p.tasks)
        .find((t) => t.id === taskId);
      if (projectTask) {
        const project = projects.find((p) =>
          p.tasks.some((t) => t.id === taskId),
        );
        if (project) {
          const updatedTasks = project.tasks.map((t) =>
            t.id === taskId ? { ...t, ...updates } : t,
          );
          handleSaveProject({ ...project, tasks: updatedTasks });
        }
      } else {
        const task = tasks.find((t) => t.id === taskId);
        if (task) handleSaveTask({ ...task, ...updates });
      }
    },
    hydrated: true,
    onReminderFired: (task) => {
      addToast({
        title: "Task Reminder",
        description: `Reminder: ${task.title}`,
        actions: [
          { label: "Open", onClick: () => openModal("TASK_FORM", { task }) },
        ],
      });
      // Add to notifications list
      setNotifications((prev) => [
        {
          id: `notif-rem-${Date.now()}`,
          type: "info",
          title: "Task Reminder",
          message: task.title,
          timestamp: new Date().toISOString(),
          isRead: false,
          severity: "Medium",
          icon: null, // Can pass icon here if needed
          taskId: task.id,
        },
        ...prev,
      ]);
    },
    globalSnoozeUntil: load(KEYS.globalSnoozeUntil, null),
    onOpenTask: (task) => openModal("TASK_FORM", { task }),
    currentUserId: currentUser?.id,
    isReminderOnCooldown: isReminderOnCooldown,
    catchUpSweepTrigger: catchUpTrigger,
  });

  // Helper to determine main content wrapper classes based on view
  // Removed 'PROJECTS' from here as requested in previous turn to fix margin issues
  const isFullHeightView = ["CALENDAR", "LEADS", "CLIENTS", "PROJECTS", "TASKS", "MY_TASKS", "FINANCE"].includes(currentView);

  if (!currentUser) {
    return <LoginPage onLogin={handleLogin} />;
  }

  const renderView = () => {
    switch (currentView) {
      case "PACKAGE_BUILDER":
        // My Agency pricing tool as its own module (secret rates + builder).
        return (
          <div className="p-4 sm:p-6 space-y-6 overflow-y-auto h-full">
            <PackageRatesSettingsView
              appSettings={appSettings}
              onSaveSettings={(newSettings) => setAppSettings(newSettings)}
              hasPermission={hasPermission}
              currentUserName={currentUser?.name}
            />
            <PackageBuilderView
              appSettings={appSettings}
              onSaveSettings={(newSettings) => setAppSettings(newSettings)}
              hasPermission={hasPermission}
              clients={clients}
              onUpdateClient={(c) => setClients(clients.map((x) => (x.id === c.id ? c : x)), { type: "update", payload: { old: clients.find((x) => x.id === c.id), new: c }, description: `Updated ${c.name} package` })}
              onCreateQuotation={(data) => {
                handleSaveProposal({ clientId: data.clientId, title: data.title, subject: data.title, content: data.content, message: data.content, estimatedBudget: data.budget, status: "Draft" });
              }}
              currentUserName={currentUser?.name}
            />
          </div>
        );
      case "DASHBOARD":
        return (
          <>
          <SelfCheckIn
            member={currentUser}
            records={dailyAttendanceRecords}
            officeIps={appSettings.attendance?.officeIps || []}
            canManageOffice={hasPermission("adminSettings", "canManage")}
            onSaveAttendance={(record) =>
              setDailyAttendanceRecords((prev) =>
                prev.some((r) => r.date === record.date)
                  ? prev.map((r) => (r.date === record.date ? record : r))
                  : [...prev, record],
              )
            }
            onSetOfficeIps={(ips) =>
              setAppSettings({ ...appSettings, attendance: { ...appSettings.attendance, officeIps: ips } })
            }
          />
          <DashboardView
            clients={billableClients}
            invoices={invoices}
            payments={payments}
            opportunities={opportunities}
            leads={visibleLeads}
            projects={projects}
            teamMembers={teamMembers}
            expenses={expenses}
            timeLogs={[]}
            leaveRequests={leaveRequests}
            dailyAttendanceRecords={dailyAttendanceRecords}
            activityHistory={activityHistory}
            appSettings={appSettings}
            hasPermission={hasPermission}
            setCurrentView={setCurrentView}
            campaigns={campaigns}
            proposals={proposals}
            audits={audits}
            dashboardSuggestions={[]}
            onOpenCampaignReportModal={(c) =>
              openModal("CAMPAIGN_REPORT", { campaign: c })
            }
            currentUser={currentUser}
            onOpenLeadFormModal={() => openModal("LEAD_FORM")}
            onOpenClientFormModal={() => openModal("CLIENT_FORM")}
            onOpenProjectFormModal={() => openModal("PROJECT_FORM")}
            onOpenInvoiceModal={() => openModal("INVOICE_FORM")}
            onOpenExpenseModal={() => openModal("EXPENSE_FORM")}
            onOpenPaymentModal={() => openModal("PAYMENT_FORM")}
            onOpenTimeLogModal={(log, defaults) =>
              openModal("TIME_LOG_FORM", { timeLog: log, ...defaults })
            }
            onOpenTaskModal={() => openModal("TASK_FORM")}
            onMarkTaskAsDone={(taskId) => {
              const task = allTasks.find((t) => t.id === taskId);
              if (task)
                handleSaveTask({
                  ...task,
                  status: task.status === "Done" ? "To Do" : "Done",
                  completed: task.status !== "Done",
                });
            }}
            onOpenEmailComposeModal={(email) =>
              openModal("EMAIL_COMPOSE", { initialEmail: email })
            }
            onSelectClientForDetail={handleSelectClientForDetail}
            allTasks={allTasks}
            onSelectTask={(t) => openModal("TASK_FORM", { task: t })}
          />
          </>
        );
      case "COMMUNICATION":
        return (
          <CommunicationView
            emails={emails}
            chatContacts={chatContacts}
            chatMessages={chatMessages}
            currentUser={currentUser}
            activeTab={activeCommunicationTab}
            setActiveTab={setActiveCommunicationTab}
            hasPermission={hasPermission}
            onOpenComposeModal={(email) =>
              openModal("EMAIL_COMPOSE", { initialEmail: email })
            }
            onOpenViewEmailModal={(email) =>
              openModal("VIEW_EMAIL", { emailMessage: email })
            }
            onMoveToTrash={(emailId, currentFolder) =>
              setEmails((prev) =>
                prev.map((e) =>
                  e.id === emailId
                    ? currentFolder === "trash"
                      // Already in Trash: restore it to wherever it came from.
                      ? { ...e, folder: e.previousFolder || "inbox", previousFolder: undefined }
                      : { ...e, folder: "trash" as EmailFolder, previousFolder: currentFolder }
                    : e,
                ),
              )
            }
            onDeletePermanently={(emailId) =>
              setEmails((prev) => prev.filter((e) => e.id !== emailId))
            }
            onToggleStar={(emailId) =>
              setEmails((prev) =>
                prev.map((e) =>
                  e.id === emailId ? { ...e, isStarred: !e.isStarred } : e,
                ),
              )
            }
            onSendMessage={handleSendMessage}
            onMarkContactAsRead={(id) =>
              setChatContacts((prev) =>
                prev.map((c) => (c.id === id ? { ...c, unreadCount: 0 } : c)),
              )
            }
          />
        );
      case "LEADS":
        return (
          <LeadsView
            leads={visibleLeads}
            auditRecords={auditRecords}
            teamMembers={teamMembers}
            trashCount={trashedLeads.length}
            onOpenTrash={() => setShowTrash(true)}
            onAddLead={() => openModal("LEAD_FORM")}
            onEditLead={(l) => openModal("LEAD_FORM", { lead: l })}
            onDeleteLead={(id) => {
              const removed = leads.find((l) => l.id === id);
              setLeads(
                leads.filter((l) => l.id !== id),
                {
                  type: "delete",
                  payload: removed!,
                  description: "Deleted lead",
                },
              );
              // Step 11A: keep a recoverable copy in Trash (30 days) instead of losing it.
              if (removed) {
                setTrashedLeads((prev) => [
                  { lead: removed, deletedAt: Date.now(), deletedBy: currentUser?.name },
                  ...prev.filter((t) => t.lead.id !== removed.id),
                ]);
                logActivity({ actionType: "DELETE_LEAD", entityType: "Lead", entityId: removed.id, entityName: removed.name, details: `Moved lead "${removed.name}" to Trash` });
              }
              // Deleting a lead in the agency CRM must NOT remove it from the
              // client's own portal — the client's portal owns its leads. We only
              // push a fresh snapshot; the portal keeps the lead (sync merges it).
              if (removed?.clientId) {
                window.setTimeout(() => portalSyncNow(removed.clientId!), 400);
              }
            }}
            onUpdateStatus={(id, status) => {
              const lead = leads.find((l) => l.id === id);
              if (lead) {
                setLeads(
                  leads.map((l) => (l.id === id ? { ...l, status } : l)),
                  {
                    type: "update",
                    payload: { old: lead, new: { ...lead, status } },
                    description: `Updated lead status to ${status}`,
                  },
                );
                if (lead.status !== status) logActivity({ actionType: "STAGE_CHANGE", entityType: "Lead", entityId: lead.id, entityName: lead.name, details: `Moved "${lead.name}" from ${lead.status} to ${status}` });
              }
            }}
            onCreateProposal={(leadId) => {
              const lead = leads.find((l) => l.id === leadId);
              if (lead)
                openModal("PROPOSAL_FORM", { prefillClientId: leadId });
            }}
            hasPermission={hasPermission}
            onImportLeads={(leadsToImport) => {
              // De-dupe by phone (last 10 digits) within the same client: a repeat phone
              // is MERGED into the existing lead (note + any missing address/stage/details)
              // instead of creating a second lead. Leads with no valid phone are kept as-is.
              const d10 = (p: unknown) => String(p || "").replace(/\D/g, "").slice(-10);
              const keyOf = (l: { phone?: string; clientId?: string }) => `${l.clientId || ""}|${d10(l.phone)}`;
              const existing = new Map<string, boolean>();
              leads.forEach((l) => { const k = d10(l.phone); if (k.length === 10) existing.set(keyOf(l), true); });
              const seen = new Set<string>();
              const fresh: typeof leadsToImport = [];
              const merges = new Map<string, typeof leadsToImport>();
              leadsToImport.forEach((nl) => {
                const k = d10(nl.phone); const key = keyOf(nl);
                if (k.length === 10 && (existing.has(key) || seen.has(key))) {
                  (merges.get(key) || merges.set(key, []).get(key)!).push(nl);
                } else { if (k.length === 10) seen.add(key); fresh.push(nl); }
              });
              let next = [...fresh, ...leads];
              if (merges.size) {
                next = next.map((l) => {
                  const dups = merges.get(keyOf(l));
                  if (!dups || !dups.length) return l;
                  const extraNote = dups.map((x: any) => x.notes).filter(Boolean).join("\n");
                  const withAddr = dups.find((x: any) => x.address);
                  const withStage = dups.find((x: any) => x.clientStage);
                  const mergedDetails = dups.reduce((acc: any, x: any) => ({ ...acc, ...(x.details || {}) }), {});
                  return {
                    ...l,
                    notes: [l.notes, extraNote].filter(Boolean).join("\n\n"),
                    ...(!(l as any).address && withAddr ? { address: (withAddr as any).address } : {}),
                    ...((withStage as any)?.clientStage && !(l as any).clientStage ? { clientStage: (withStage as any).clientStage, clientStageAt: (withStage as any).clientStageAt } : {}),
                    ...(Object.keys(mergedDetails).length ? { details: { ...((l as any).details || {}), ...mergedDetails } } : {}),
                  } as typeof l;
                });
              }
              setLeads(next, { type: "batch", payload: {}, description: `Imported ${fresh.length} leads` });
              return fresh.length;
            }}
            onSelectLeadForDetail={setSelectedLead}
            onOpenAuditFormModal={(l) => openModal("AUDIT_FORM", { lead: l })}
            onOpenAuditReportModal={(l, ar) =>
              openModal("AUDIT_REPORT", { lead: l, auditRecord: ar })
            }
            onOpenFollowUpModal={(l, initialNote) =>
              openModal("FOLLOW_UP", { lead: l, initialNote })
            }
            onOpenEmailComposeModal={(l) =>
              openModal("EMAIL_COMPOSE", {
                initialEmail: { recipientEmail: l.email },
              })
            }
            onNavigateToAuditCreate={handleNavigateToAuditCreate}
          />
        );
      case "CLIENTS":
        return (
          <ClientsView
            clients={clients}
            invoices={invoices}
            payments={payments}
            opportunities={opportunities}
            projects={projects}
            marketingAudits={marketingAudits}
            onViewAuditDetail={(a) =>
              openModal("AUDIT_REPORT", { auditRecord: a })
            }
            onAddClient={() => openModal("CLIENT_FORM")}
            onEditClient={(c) => openModal("CLIENT_FORM", { client: c })}
            onSetupOwnBrand={() => {
              const existing = clients.find((c) => /techinfigo/i.test(`${c.companyName || ''} ${c.name}`));
              if (existing) {
                if (!existing.isInternal) handleSaveClient({ ...existing, isInternal: true });
                return;
              }
              handleSaveClient({
                id: "",
                name: currentUser?.name || "Sachin Bauddh",
                companyName: "Techinfigo",
                email: "info@techinfigo.com",
                phone: "9557338487",
                website: "https://www.techinfigo.com",
                industry: "Digital Marketing (own brand)",
                address: "Sanjay Place, Agra",
                dateAdded: new Date().toISOString(),
                invoiceRequired: false,
                isInternal: true,
                healthStatus: "Healthy",
                roi: { current: 0, goal: 0 },
                nextAction: { title: "Plan this month's content", dueDate: new Date().toISOString() },
                recentActivity: [],
              });
            }}
            onDeleteClient={(id) => {
              setClients(
                clients.filter((c) => c.id !== id),
                {
                  type: "delete",
                  payload: clients.find((c) => c.id === id)!,
                  description: "Deleted client",
                },
              );
            }}
            hasPermission={hasPermission}
            onSelectClientForDetail={handleSelectClientForDetail}
            onOpenProjectsDrawer={(config) =>
              setProjectsDrawerConfig(config || { mode: "view" })
            }
          />
        );
      case "CLIENT_DETAIL":
        if (!selectedClient) return null;
        return (
          <ClientDetailView
            onClose={handleClientDetailClose}
            client={selectedClient}
            projects={projects.filter((p) => p.clientId === selectedClient.id)}
            campaigns={campaigns.filter(
              (c) => c.clientId === selectedClient.id,
            )}
            invoices={invoices.filter((i) => i.clientId === selectedClient.id)}
            payments={payments}
            opportunities={opportunities.filter((o) => o.clientId === selectedClient.id)}
            onAddClientPayment={handleAddClientPayment}
            onDeletePayment={handleDeletePayment}
            onSaveOpportunity={handleSaveOpportunity}
            onDeleteOpportunity={handleDeleteOpportunity}
            clientPlans={clientPlans.filter((p) => p.clientId === selectedClient.id)}
            onSavePlan={handleSavePlan}
            onDeletePlan={handleDeletePlan}
            onStartInvoiceForService={(client, service) =>
              openModal("INVOICE_FORM", { invoice: null, client: { ...client, agreedServices: [service] } })
            }
            onOpenProposalPanel={(p) => setActivePanel({ type: "PROPOSAL_DETAIL_PANEL", props: { proposal: p } })}
            onStartProjectForService={(client, service) =>
              openModal("PROJECT_FORM", { project: null, prefillClientId: client.id, prefillServiceId: service.id })
            }
            marketingAudits={marketingAudits.filter(
              (a) => a.clientId === selectedClient.id,
            )}
            proposals={proposals.filter(
              (p) => p.clientId === selectedClient.id,
            )}
            audits={audits.filter(
              (a) =>
                a.entityType === "Client" && a.entityId === selectedClient.id,
            )}
            clientDocuments={clientDocuments.filter(
              (d) => d.clientId === selectedClient.id,
            )}
            teamMembers={teamMembers}
            currentUser={currentUser}
            appSettings={appSettings}
            hasPermission={hasPermission}
            activeModalType={activeModal?.type || null}
            isModalFormDirty={false}
            openModal={openModal}
            closeModal={closeModal}
            setModalFormDirty={() => {}}
            handleRequestActionWithDirtyCheck={(action) => action()}
            onOpenProjectModal={(p) =>
              openModal("PROJECT_FORM", {
                project: p,
                prefillClientId: selectedClient.id,
              })
            }
            onOpenCampaignModal={(c) =>
              openModal("CAMPAIGN_FORM", {
                campaign: c,
                prefillClientId: selectedClient.id,
              })
            }
            onOpenInvoiceModal={(i, prefillClient) =>
              openModal("INVOICE_FORM", { invoice: i, client: prefillClient })
            }
            onOpenInvoiceDetailPanel={(i) =>
              setActivePanel({
                type: "INVOICE_DETAIL_PANEL",
                props: { invoice: i },
              })
            }
            onOpenProjectDetail={setSelectedProject}
            onOpenCampaignReportModal={(c) =>
              openModal("CAMPAIGN_REPORT", { campaign: c })
            }
            onOpenAuditDetailModal={(a) =>
              openModal("AUDIT_REPORT", { auditRecord: a })
            }
            onOpenAuditRequestModal={(req, prefillClient) =>
              openModal("AUDIT_FORM", {
                auditRequest: req,
                client: prefillClient,
              })
            }
            onAddClientDocument={(clientId, file) => {
              // No file server — store the file inline as a base64 data URL.
              // Firestore caps documents at ~1MB, so warn on large files.
              if (file.size > 800 * 1024) {
                alert("Please choose a file under 800KB — larger files can't sync to the cloud reliably.");
                return;
              }
              const reader = new FileReader();
              reader.onload = () => {
                const doc: ClientDocument = {
                  id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  clientId,
                  name: file.name,
                  url: String(reader.result),
                  type: file.type || "file",
                  size: file.size,
                  uploadDate: new Date().toISOString(),
                };
                setClientDocuments((prev) => [doc, ...prev]);
              };
              reader.readAsDataURL(file);
            }}
            onDeleteClientDocument={(documentId) =>
              setClientDocuments((prev) => prev.filter((d) => d.id !== documentId))
            }
            onUpdateProject={handleSaveProject}
            onBatchUpdateProjects={handleBatchUpdateProjects}
            onDeleteProject={(id) => {
              setProjects(
                projects.filter((p) => p.id !== id),
                {
                  type: "delete",
                  payload: projects.find((p) => p.id === id)!,
                  description: "Deleted project",
                },
              );
            }}
            onUpdateInvoiceStatus={(id, status) =>
              setInvoices(
                invoices.map((i) =>
                  i.id === id
                    ? status === "Paid"
                      ? { ...i, status, paidBy: "hand" as const, paidDate: i.paidDate || new Date().toISOString() }
                      : { ...i, status, paidBy: undefined, paidDate: undefined }
                    : i,
                ),
              )
            }
            onDeleteInvoice={handleDeleteInvoice}
            onProcessRecurringInvoices={handleProcessRecurringInvoices}
            onRevertClientToLead={handleRevertClientToLead}
            onUpdateClient={handleSaveClient}
            onSyncPortal={(id) => portalSyncNow(id)}
            tasks={allTasks}
          />
        );
      case "PROJECTS":
        return (
          <ProjectsView
            projects={projects}
            clients={clients}
            teamMembers={teamMembers}
            currentUser={currentUser}
            onOpenProjectFormModal={(p) =>
              openModal("PROJECT_FORM", { project: p })
            }
            onDeleteProject={(id) => {
              setProjects(
                projects.filter((p) => p.id !== id),
                {
                  type: "delete",
                  payload: projects.find((p) => p.id === id)!,
                  description: "Deleted project",
                },
              );
            }}
            onViewProjectDetail={setSelectedProject}
            hasPermission={hasPermission}
            onUpdateProject={handleSaveProject}
            onBatchUpdateProjects={handleBatchUpdateProjects}
          />
        );
      case "TASKS":
      case "MY_TASKS":
        return (
          <MyTasksView
            tasks={allTasks}
            projects={projects}
            teamMembers={teamMembers}
            currentUser={currentUser}
            onMarkTaskAsDone={(taskId) => {
              const task = allTasks.find((t) => t.id === taskId);
              if (task)
                handleSaveTask({
                  ...task,
                  status: task.status === "Done" ? "To Do" : "Done",
                  completed: task.status !== "Done",
                });
            }}
            onEditTask={(task) => openModal("TASK_FORM", { task })}
            onDeleteTask={(taskId) => {
              // Remember this deletion so a lagging cloud snapshot can't re-add it.
              deletedTaskIdsRef.current.add(taskId);
              // Tasks can live in TWO places: the top-level tasks array (global
              // tasks, synced per-doc to Firestore) and embedded inside a project
              // (projects blob). Delete from BOTH, or a project task reappears
              // because the projects state still holds it.
              if (currentUid) deleteTaskFromCloud(currentUid, taskId);
              const inTopLevel = tasks.find((t) => t.id === taskId);
              if (inTopLevel) {
                setTasks(tasks.filter((t) => t.id !== taskId), {
                  type: "delete",
                  payload: inTopLevel,
                  description: "Deleted task",
                });
              }
              const owningProject = projects.find((p) =>
                (p.tasks || []).some((t) => t.id === taskId),
              );
              if (owningProject) {
                const updatedProjects = projects.map((p) =>
                  p.id === owningProject.id
                    ? { ...p, tasks: (p.tasks || []).filter((t) => t.id !== taskId) }
                    : p,
                );
                setProjects(updatedProjects, {
                  type: "batch",
                  payload: null,
                  description: "Deleted task from project",
                });
              }
            }}
            onOpenTimeLogModal={(log, defaults) =>
              openModal("TIME_LOG_FORM", { timeLog: log, ...defaults })
            }
            onOpenTaskModal={() => openModal("TASK_FORM")}
            onOpenProjectDetailModal={setSelectedProject}
            onOpenLeadDetail={(leadId) => {
              const lead = leads.find((l) => l.id === leadId);
              if (lead) setSelectedLead(lead);
            }}
            onOpenClientDetail={(clientId) => {
              const client = clients.find((c) => c.id === clientId);
              if (client) handleSelectClientForDetail(client);
            }}
            setCurrentView={setCurrentView}
          />
        );
      case "HR_MODULE":
        return (
          <HRModuleView
            teamMembers={teamMembers}
            onOpenTeamMemberHRFormModal={(m) =>
              openModal("TEAM_MEMBER_HR_FORM", { member: m })
            }
            onDeleteTeamMemberHR={handleDeleteTeamMemberHR}
            onOpenTeamMemberHRDetailModal={(m) =>
              openModal("TEAM_MEMBER_HR_DETAIL", { member: m })
            }
            leaveRequests={leaveRequests}
            currentUser={currentUser}
            onOpenLeaveRequestModal={(lr) =>
              openModal("LEAVE_REQUEST_FORM", { leaveRequest: lr })
            }
            onUpdateLeaveStatus={handleUpdateLeaveStatus}
            onCancelLeaveRequest={handleCancelLeaveRequest}
            dailyAttendanceRecords={dailyAttendanceRecords}
            onSaveAttendance={(record) =>
              setDailyAttendanceRecords((prev) => {
                const exists = prev.some((r) => r.date === record.date);
                return exists
                  ? prev.map((r) => (r.date === record.date ? record : r))
                  : [...prev, record];
              })
            }
            onOpenMarkAttendanceModal={() => openModal("MARK_ATTENDANCE")}
            performanceReviews={performanceReviews}
            onOpenPerformanceReviewModal={(emp, rev) =>
              openModal("PERFORMANCE_REVIEW", {
                employee: emp,
                existingReview: rev,
              })
            }
            onOpenApproveLeavesModal={() =>
              openModal("APPROVE_LEAVES", {
                pendingRequests: leaveRequests.filter(
                  (l) => l.status === "Pending",
                ),
              })
            }
            onOpenUploadHRDocumentModal={(defaults) =>
              openModal("UPLOAD_HR_DOC", { defaults })
            }
            onOpenScheduleExitInterviewModal={() =>
              openModal("SCHEDULE_EXIT_INTERVIEW")
            }
            hrDocuments={hrDocuments}
            onSaveHRDocument={handleSaveHRDocument}
            hasPermission={hasPermission}
            roleDefinitions={roleDefinitions}
            appSettings={appSettings}
            payrollRecords={payrollRecords}
            onOpenOnboardingChecklistModal={(m) =>
              openModal("ONBOARDING_CHECKLIST", { member: m })
            }
            onOpenExitChecklistModal={(m) =>
              openModal("EXIT_CHECKLIST", { member: m })
            }
            onOpenPayslipModal={(pr, m) =>
              openModal("PAYSLIP", { payrollRecord: pr, member: m })
            }
            onOpenProcessSalaryModal={(pr, m) =>
              openModal("PROCESS_SALARY", { payrollRecord: pr, member: m })
            }
            onRunBulkPayroll={handleRunBulkPayroll}
          />
        );
      case "FINANCE":
        return (
          <FinanceView
            invoices={invoices}
            clients={billableClients}
            onAddInvoice={() => openModal("INVOICE_FORM")}
            onEditInvoice={(i) => openModal("INVOICE_FORM", { invoice: i })}
            onDeleteInvoice={handleDeleteInvoice}
            onUpdateStatus={(id, status) =>
              setInvoices(
                invoices.map((i) =>
                  i.id === id
                    ? status === "Paid"
                      ? { ...i, status, paidBy: "hand" as const, paidDate: i.paidDate || new Date().toISOString() }
                      : { ...i, status, paidBy: undefined, paidDate: undefined }
                    : i,
                ),
              )
            }
            onProcessRecurringInvoices={handleProcessRecurringInvoices}
            onOpenInvoiceBillModal={(i) =>
              openModal("INVOICE_BILL_VIEW", { invoice: i })
            }
            onOpenInvoiceDetailPanel={(i) =>
              setActivePanel({
                type: "INVOICE_DETAIL_PANEL",
                props: { invoice: i },
              })
            }
            expenses={expenses}
            projects={projects}
            onAddExpense={() => openModal("EXPENSE_FORM")}
            onEditExpense={(e) => openModal("EXPENSE_FORM", { expense: e })}
            onDeleteExpense={handleDeleteExpense}
            onUpdateInvoiceStatus={(id, status) =>
              setInvoices((prev) =>
                prev.map((i) => (i.id === id ? { ...i, status } : i)),
              )
            }
            appSettings={appSettings}
            hasPermission={hasPermission}
          />
        );
      case "AUDITS":
        return (
          <AuditsView
            audits={audits}
            onSaveAudit={handleSaveNewAudit}
            onDeleteAudit={handleDeleteAudit}
            prefillData={auditPrefillData}
          />
        );
      case "CALENDAR":
        return (
          <CalendarView
            projects={projects}
            invoices={invoices}
            leads={leads}
            marketingAudits={marketingAudits}
            leaveRequests={leaveRequests}
            clients={clients}
            clientPlans={clientPlans}
            onAddClientPlans={(items) => setClientPlans((prev) => { const m = new Map(prev.map((p) => [p.id, p])); items.forEach((it) => m.set(it.id, it)); return [...m.values()]; })}
            customEvents={customCalendarEvents}
            onAddCustomEvent={(title, date, notes) =>
              setCustomCalendarEvents((prev) => [
                ...prev,
                { id: `cal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, title, date: date.toISOString(), notes },
              ])
            }
            onDeleteCustomEvent={(id) =>
              setCustomCalendarEvents((prev) => prev.filter((e) => e.id !== id))
            }
          />
        );
      case "SOP_LIBRARY":
        return (
          <SOPLibraryView
            sops={sops}
            onEditSOP={(sop) => openModal("SOP_FORM", { sop })}
            onAddSOP={() => openModal("SOP_FORM")}
            onDeleteSOP={handleDeleteSOP}
          />
        );
      case "INTEGRATIONS":
        return <IntegrationsHub clients={clients} />;
      case "TOOLS":
        return <ToolsView />;
      case "USER_PROFILE":
        return (
          <UserProfileView
            currentUser={currentUser}
            onUpdateProfile={handleUpdateProfile}
            onUpdateProfilePicture={handleUpdateProfilePicture}
            roleDefinitions={roleDefinitions}
          />
        );
      case "ADMIN_PANEL":
        return (
          <SettingsView
            isOpen={true}
            teamMembers={teamMembers}
            roleDefinitions={roleDefinitions}
            appSettings={appSettings}
            clients={clients}
            onUpdateClient={(c) => setClients(clients.map((x) => (x.id === c.id ? c : x)), { type: "update", payload: { old: clients.find((x) => x.id === c.id), new: c }, description: `Updated ${c.name} features` })}
            onLogActivity={logActivity}
            integrationPlatforms={[]}
            activityHistory={[]}
            apiKeys={[]}
            webhooks={[]}
            currentUser={currentUser}
            emailTemplates={emailTemplates}
            customFields={customFields}
            onSaveRoleDefinitions={(roles) => setRoleDefinitions(roles)}
            onSaveSettings={(newSettings) => setAppSettings(newSettings)}
            onCreateQuotation={(data) => {
              // Part K (K4): make a draft quotation from a built package. Reuses the
              // normal proposal save path (content-style proposal); client sees scope
              // + price only — never hours, costs or margin.
              handleSaveProposal({ clientId: data.clientId, title: data.title, subject: data.title, content: data.content, message: data.content, estimatedBudget: data.budget, status: "Draft" });
            }}
            onAddTeamMember={() => openModal("TEAM_MEMBER_HR_FORM")}
            onEditTeamMember={(m) => openModal("TEAM_MEMBER_HR_FORM", { member: m })}
            onViewTeamMember={(m) => openModal("TEAM_MEMBER_HR_DETAIL", { member: m })}
            onDeleteTeamMember={(memberId) => {
              if (window.confirm("Remove this team member? This cannot be undone.")) {
                handleDeleteTeamMemberHR(memberId);
              }
            }}
            onConnectIntegration={() => {}}
            onRevokeApiKey={() => {}}
            onAddApiKey={() => {}}
            onAddWebhook={() => {}}
            onUpdateWebhook={() => {}}
            onDeleteWebhook={() => {}}
            onSaveEmailTemplates={(templates) => setEmailTemplates(templates)}
            onDeleteCustomField={handleDeleteCustomField}
            onOpenCustomFieldFormModal={(field) =>
              openModal("CUSTOM_FIELD_FORM", { field })
            }
            onRepairStorage={repairStorage}
            onExportData={handleExportData}
            cloudSyncOn={!!currentUid}
            onImportData={handleImportData}
            hasPermission={hasPermission}
            activeSection={"general"}
            setActiveSection={() => {}}
            onClose={() => setCurrentView("DASHBOARD")}
          />
        );
      default:
        return null;
    }
  };

  // Phase 4: the Clients workspace is a self-contained shell (its own look + menu),
  // shown instead of the agency layout so no agency data can ever appear here.
  if (wsOn && workspace === 'clients') {
    return (
      <ClientsWorkspace
        clients={clients}
        clientLeads={visibleLeads}
        selectedClientId={selectedClientId}
        onSelectClient={setSelectedClientId}
        onBackToAgency={() => changeWorkspace('agency')}
        onUpdateClient={(c) => setClients(clients.map((x) => (x.id === c.id ? c : x)), { type: 'update', payload: { old: clients.find((x) => x.id === c.id), new: c }, description: `Updated ${c.name} tags` })}
        theme={theme}
        onToggleTheme={toggleTheme}
        onUpdateLead={(lead) => setLeads(leads.map((l) => (l.id === lead.id ? lead : l)), { type: 'update', payload: { old: leads.find((l) => l.id === lead.id), new: lead }, description: `Client lead stage changed` })}
        onSyncClient={(cid) => portalSyncNow(cid)}
        onAddLead={(data) => {
          const newLead: Lead = {
            id: `lead-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            name: data.name,
            email: "",
            phone: data.phone || undefined,
            clientId: data.clientId,
            source: data.source || "Added in CRM",
            status: "New Lead",
            clientStage: "new",
            dateAdded: new Date().toISOString(),
            leadType: "General",
          };
          setLeads([newLead, ...leads], { type: 'create', payload: newLead, description: `Added lead ${newLead.name}` });
          logActivity({ actionType: "CREATE_LEAD", entityType: "Lead", entityId: newLead.id, entityName: newLead.name, details: `Added lead "${newLead.name}" (clients workspace)` });
          portalSyncNow(data.clientId);
        }}
      />
    );
  }

  return (
    <div
      className={`flex h-screen bg-bg-canvas dark:bg-zinc-900 text-text-base dark:text-slate-200 font-sans transition-colors duration-300 ${theme}`}
    >
      <Sidebar
        currentView={currentView}
        setCurrentView={setCurrentView}
        appSettings={appSettings}
        onLogout={handleLogout}
        currentUser={currentUser}
        hasPermission={hasPermission}
        onOpenAdminPanel={() => setCurrentView("ADMIN_PANEL")}
        isSidebarOpen={isMobileSidebarOpen}
        setIsSidebarOpen={setIsMobileSidebarOpen}
        isCollapsed={isSidebarCollapsed}
        badges={{ leadsUnread: newEnquiries }}
      />
      <MobileBottomNav
        currentView={currentView}
        setCurrentView={(v) => { setIsMobileSidebarOpen(false); setCurrentView(v); }}
        onOpenMenu={() => setIsMobileSidebarOpen(true)}
        onQuickAdd={() => setIsAddMenuOpen(true)}
        leadsBadge={newEnquiries}
      />
      <AddMenu
        open={isAddMenuOpen}
        onClose={() => setIsAddMenuOpen(false)}
        items={([
          { label: "Lead", hint: "quick", Icon: UserPlus, onClick: () => setIsQuickAddOpen(true), show: hasPermission("leads", "canCreate") },
          { label: "Lead", hint: "full form", Icon: ListPlus, onClick: () => openModal("LEAD_FORM"), show: hasPermission("leads", "canCreate") },
          { label: "Client", Icon: Briefcase, onClick: () => openModal("CLIENT_FORM"), show: hasPermission("clients", "canCreate") },
          { label: "Task", Icon: ClipboardCheck, onClick: () => openModal("TASK_FORM"), show: hasPermission("tasks", "canCreate") },
          { label: "Project", Icon: FolderKanban, onClick: () => openModal("PROJECT_FORM"), show: hasPermission("projects", "canCreate") },
          { label: "Invoice", Icon: FileText, onClick: () => openModal("INVOICE_FORM"), show: hasPermission("invoices", "canCreate") },
          { label: "Payment", hint: "received", Icon: Wallet, onClick: () => openModal("PAYMENT_FORM"), show: hasPermission("invoices", "canEdit") },
          { label: "Expense", Icon: Receipt, onClick: () => openModal("EXPENSE_FORM"), show: hasPermission("expenses", "canCreate") },
        ] as (AddMenuItem & { show: boolean })[]).filter((i) => i.show)}
      />
      <QuickAddLead
        open={isQuickAddOpen}
        onClose={() => setIsQuickAddOpen(false)}
        onSave={(lead) => {
          setLeads([lead, ...leads], {
            type: "batch",
            payload: {},
            description: `Added lead ${lead.name}`,
          });
          logActivity({ actionType: "CREATE_LEAD", entityType: "Lead", entityId: lead.id, entityName: lead.name, details: `Added lead "${lead.name}" (quick add)` });
        }}
      />
      <TrashModal
        isOpen={showTrash}
        onClose={() => setShowTrash(false)}
        trashedLeads={trashedLeads}
        onRestore={restoreTrashedLead}
        onPurge={purgeTrashedLead}
        onEmptyTrash={emptyTrash}
      />
      <div className="flex-1 flex flex-col overflow-hidden relative pb-16 lg:pb-0">
        <TopNavbar
          currentUser={currentUser}
          onLogout={handleLogout}
          workspacesEnabled={wsOn}
          workspace={workspace}
          onSetWorkspace={changeWorkspace}
          workspaceClients={billableClients.map((c) => ({ id: c.id, name: c.name }))}
          selectedClientId={selectedClientId}
          onSelectClient={changeSelectedClient}
          onToggleSidebar={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
          onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          isCollapsed={isSidebarCollapsed}
          currentTheme={theme}
          onToggleTheme={toggleTheme}
          notifications={notifications}
          unreadEmails={emails.filter((e) => !e.isRead && e.folder === "inbox")}
          unreadChats={chatContacts.filter((c) => (c.unreadCount || 0) > 0)}
          chatMessages={chatMessages}
          unreadChatCount={chatContacts.reduce(
            (sum, c) => sum + (c.unreadCount || 0),
            0,
          )}
          onMarkContactAsRead={(id) =>
            setChatContacts((prev) =>
              prev.map((c) => (c.id === id ? { ...c, unreadCount: 0 } : c)),
            )
          }
          setCurrentView={setCurrentView}
          setActiveCommunicationTab={setActiveCommunicationTab}
          onOpenViewEmailModal={(email) =>
            openModal("VIEW_EMAIL", { emailMessage: email })
          }
          onMarkEmailRead={(id) =>
            setEmails((prev) =>
              prev.map((e) => (e.id === id ? { ...e, isRead: true } : e)),
            )
          }
          onMarkNotificationRead={(id) =>
            setNotifications((prev) =>
              prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
            )
          }
          onOpenTaskModal={() => {
            const defaultLink = selectedLead
              ? { type: "lead" as const, id: selectedLead.id, name: selectedLead.name }
              : selectedClient
                ? {
                    type: "client" as const,
                    id: selectedClient.id,
                    name: selectedClient.companyName || selectedClient.name,
                  }
                : undefined;
            openModal("TASK_FORM", defaultLink ? { defaultLink } : undefined);
          }}
          globalSnoozeUntil={load(KEYS.globalSnoozeUntil, null)}
          onSetGlobalSnooze={(val) => {
            save(KEYS.globalSnoozeUntil, val);
          }}
          onSnoozeNotification={(taskId) =>
            setNotifications((prev) =>
              prev.map((n) =>
                n.taskId === taskId
                  ? { ...n, snoozedUntil: new Date(Date.now() + 30 * 60 * 1000).toISOString() }
                  : n,
              ),
            )
          }
          onOpenTaskFromNotification={(taskId) => {
            const task = allTasks.find((t) => t.id === taskId);
            if (task) openModal("TASK_FORM", { task });
          }}
        />
        <main
          className={`flex-1 overflow-x-hidden ${isFullHeightView ? "h-full overflow-hidden p-0" : "overflow-y-auto p-4 md:p-6"} bg-bg-canvas dark:bg-zinc-900 transition-all relative`}
        >
          {urlError && (
            <UrlErrorBanner
              message={urlError}
              onDismiss={() => setUrlError(null)}
            />
          )}
          {!isFullHeightView && <NeedsAttentionPanel />}
          {renderView()}
        </main>
      </div>

      <ToastContainer toasts={toasts} removeToast={removeToast} />
      <ReportProblemButton />
      <ConsentGate onAllow={(version) => { void recordConsent({ action: 'consent given', version, permissions: CONSENT_PERMISSIONS, who: currentUser?.name || '', role: currentUser?.role || '', source: 'crm' }); }} />

      {/* Project Detail View Modal */}
      {selectedProject && (
        <ProjectDetailView
          isOpen={true}
          onClose={handleProjectDetailClose}
          project={selectedProject}
          clients={clients}
          teamMembers={teamMembers}
          currentUser={currentUser}
          onUpdateProject={(p) => handleSaveProject(p)}
          onAddTask={(pid, taskData) => {
            const newTask = {
              ...taskData,
              id: `task-${Date.now()}`,
              projectId: pid,
              status: "To Do",
              completed: false,
            } as Task;
            handleSaveTask(newTask);
          }}
          onUpdateTask={(pid, task) => handleSaveTask(task)}
          onDeleteTask={(pid, tid) => {
            if (currentUid) deleteTaskFromCloud(currentUid, tid);
            setTasks(
              tasks.filter((t) => t.id !== tid),
              {
                type: "delete",
                payload: tasks.find((t) => t.id === tid)!,
                description: "Deleted task",
              },
            );
          }}
          onEditProjectDetails={() =>
            openModal("PROJECT_FORM", { project: selectedProject })
          }
          hasPermission={hasPermission}
          onOpenTimeLogModal={(log, defaults) =>
            openModal("TIME_LOG_FORM", { timeLog: log, ...defaults })
          }
          timeLogs={[]}
          overrideZIndex="z-[1005]"
        />
      )}

      {/* Lead Detail View Modal */}
      {selectedLead && (
        <LeadDetailView
          isOpen={true}
          onClose={handleLeadDetailClose}
          lead={selectedLead}
          auditRecords={auditRecords}
          proposals={proposals}
          onboardingKickoffData={onboardingKickoffData}
          teamMembers={teamMembers}
          onEditLead={(l) => openModal("LEAD_FORM", { lead: l })}
          hasPermission={hasPermission}
          openModal={openModal}
          onOpenFollowUpModal={(l, initialNote) =>
            openModal("FOLLOW_UP", { lead: l, initialNote })
          }
          onOpenAuditFormModal={(l) => openModal("AUDIT_FORM", { lead: l })}
          onOpenAuditReportModal={(l, ar) =>
            openModal("AUDIT_REPORT", { lead: l, auditRecord: ar })
          }
          onOpenPaymentModal={() => openModal("PAYMENT_FORM")}
          onConvertLeadToClient={(l, customAttributes) => {
            const newClient: Client = {
              id: `client-${Date.now()}`,
              name: l.name,
              companyName: l.companyName,
              email: l.email,
              phone: l.phone,
              website: l.website,
              dateAdded: new Date().toISOString(),
              healthStatus: "Healthy",
              roi: { current: 0, goal: Number(customAttributes?.roiGoal || 300) },
              nextAction: {
                title: customAttributes?.nextActionTitle || "Onboarding Kickoff Meeting",
                dueDate: new Date().toISOString(),
              },
              recentActivity: [
                {
                  id: `act-conv-${Date.now()}`,
                  action: "Converted from Lead",
                  timestamp: new Date().toISOString(),
                  icon: "note",
                },
              ],
              convertedFromLeadId: l.id,
              industry: customAttributes?.industry || l.industry || "Unknown",
              tags: l.tags,
              primaryContactName: customAttributes?.primaryContactName || l.name,
              clientNotes: customAttributes?.clientNotes || "",
              customFieldValues: {
                assignedToUserId: customAttributes?.assignedToUserId || "",
                serviceInterest: customAttributes?.serviceInterest || []
              }
            };
            // The lead's proposal (signed one first) fills the client's services and prices.
            const fromProposal = bestProposalFor(l.id, proposals);
            if (fromProposal?.design) {
              newClient.agreedServices = proposalToAgreedServices(fromProposal.design);
              addToast({
                title: "Services filled from the proposal",
                description: `${newClient.agreedServices.length} service${newClient.agreedServices.length > 1 ? "s" : ""} with prices from ${fromProposal.design.number}.`,
              });
            }
            // No proposal? Turn the services picked in the wizard into agreed
            // services so the workflow, projects and Active status all work.
            if (!newClient.agreedServices?.length) {
              const picked: string[] = customAttributes?.serviceInterest || [];
              newClient.agreedServices = picked.map((name, i) => {
                const key = templateForService({ id: "", name, cost: 0, billingType: "Monthly" });
                const oneTime = templateByKey(key).billing === "Fixed";
                return { id: `svc-${Date.now()}-${i}`, name, cost: 0, billingType: oneTime ? "One-Time" : "Monthly" };
              });
            }
            handleSaveClient(newClient);
            setLeads(
              leads.map((lead) =>
                lead.id === l.id ? { ...lead, status: "Converted" } : lead,
              ),
              {
                type: "update",
                payload: { old: l, new: { ...l, status: "Converted" } },
                description: `Converted lead "${l.name}"`,
              },
            );
            if (selectedLead?.id === l.id)
              setSelectedLead((prev) =>
                prev ? { ...prev, status: "Converted" } : null,
              );
            // Right after converting, offer to start a project for each service.
            if (newClient.agreedServices?.length) {
              maybeOfferProject(newClient.id, "Client is on board.", newClient);
            }
          }}
          onUpdateStatus={(leadId, status) => {
            const lead = leads.find((l) => l.id === leadId);
            if (lead)
              setLeads(
                leads.map((l) => (l.id === leadId ? { ...l, status } : l)),
                {
                  type: "update",
                  payload: { old: lead, new: { ...lead, status } },
                  description: `Updated lead status to ${status}`,
                },
              );
            if (selectedLead?.id === leadId)
              setSelectedLead((prev) => (prev ? { ...prev, status } : null));
          }}
          openPanel={(type, props) => setActivePanel({ type, props })}
          onOpenProposalPanel={(p) =>
            setActivePanel({
              type: "PROPOSAL_DETAIL_PANEL",
              props: { proposal: p },
            })
          }
          onUpdateLeadField={(leadId, field, value) => {
            const lead = leads.find((l) => l.id === leadId);
            if (lead) {
              const updatedLead = { ...lead, [field]: value };
              setLeads(
                leads.map((l) => (l.id === leadId ? updatedLead : l)),
                {
                  type: "update",
                  payload: { old: lead, new: updatedLead },
                  description: `Updated lead ${field}`,
                },
              );
            }
            if (selectedLead?.id === leadId)
              setSelectedLead((prev) =>
                prev ? { ...prev, [field]: value } : null,
              );
          }}
          clients={clients}
          onOpenProjectsDrawer={(config) =>
            setProjectsDrawerConfig(config || { mode: "view" })
          }
          onRevertClientToLead={handleRevertClientToLead}
          tasks={allTasks}
        />
      )}

      {/* Side Panels */}
      {activePanel?.type === "INVOICE_DETAIL_PANEL" &&
        activePanel.props?.invoice &&
        (() => {
          const liveInvoice =
            invoices.find((i) => i.id === activePanel.props.invoice.id) ||
            activePanel.props.invoice;
          return (
            <InvoiceDetailPanel
              isOpen={true}
              onClose={closePanel}
              invoice={liveInvoice}
              client={clients.find((c) => c.id === liveInvoice.clientId)}
              appSettings={appSettings}
              payments={payments}
              allInvoices={invoices}
              onOpenSendModal={(inv) =>
                openModal("INVOICE_BILL_VIEW", { invoice: inv })
              }
              onRecordPayment={(inv) =>
                openModal("PAYMENT_FORM", { prefillInvoiceId: inv.id })
              }
              onUpdateStatus={(id, status) =>
                setInvoices(
                  invoices.map((i) =>
                    i.id === id
                      ? status === "Paid"
                        ? { ...i, status, paidBy: "hand" as const, paidDate: i.paidDate || new Date().toISOString() }
                        : { ...i, status, paidBy: undefined, paidDate: undefined }
                      : i,
                  ),
                )
              }
              onEditInvoice={(inv) =>
                openModal("INVOICE_FORM", { invoice: inv })
              }
              onOpenBillModal={(inv) =>
                openModal("INVOICE_BILL_VIEW", { invoice: inv })
              }
            />
          );
        })()}

      {activePanel?.type === "PROPOSAL_DETAIL_PANEL" &&
        activePanel.props?.proposal && (
          <ProposalDetailPanel
            isOpen={true}
            onClose={closePanel}
            proposal={
              proposals.find((p) => p.id === activePanel.props.proposal.id) ||
              activePanel.props.proposal
            }
            onOpenSendModal={(p) => openModal("SEND_PROPOSAL", { proposal: p })}
            onEditDesign={(p) => {
              closePanel();
              openModal("PROPOSAL_FORM", { proposal: p });
            }}
            onUpdateStatus={(id, status) => {
              setProposals(
                proposals.map((p) => (p.id === id ? { ...p, status } : p)),
              );
              // Signed: the quoted services (with their prices) become the client's Agreed Services.
              const prop = proposals.find((p) => p.id === id);
              if (status === "Signed" && prop?.design) {
                const client = clients.find((c) => c.id === prop.clientId);
                if (client) {
                  const { list, added } = mergeAgreedServices(client.agreedServices, proposalToAgreedServices(prop.design));
                  if (added) {
                    const updated = { ...client, agreedServices: list };
                    setClients(clients.map((c) => (c.id === client.id ? updated : c)), {
                      type: "update",
                      payload: { old: client, new: updated },
                      description: `Services from proposal ${prop.design.number} added to "${client.name}"`,
                    });
                    if (selectedClient?.id === client.id) setSelectedClient(updated);
                  }
                  addToast({
                    title: added ? "Services added to the client" : "Services already there",
                    description: added ? `${added} service${added > 1 ? "s" : ""} with prices added to ${client.companyName || client.name}'s Agreed Services.` : "Nothing new to add.",
                  });
                } else if (leads.some((l) => l.id === prop.clientId)) {
                  addToast({ title: "Proposal signed", description: "Its services and prices will be added when you convert this lead to a client." });
                }
              }
            }}
          />
        )}

      {activePanel?.type === "CREATE_PROPOSAL" && (
        <CreateProposalPanel
          isOpen={true}
          onClose={closePanel}
          onSave={handleSaveProposal}
          clientId={activePanel.props.clientId}
          clientName={
            clients.find((c) => c.id === activePanel.props.clientId)?.name || ""
          }
          proposal={activePanel.props.proposal}
          clients={clients}
        />
      )}

      {/* Projects Drawer */}
      <ProjectsDrawer
        isOpen={!!projectsDrawerConfig}
        onClose={() => setProjectsDrawerConfig(null)}
        config={projectsDrawerConfig || {}}
        onUpdateConfig={setProjectsDrawerConfig}
        projects={projects}
        clients={clients}
        teamMembers={teamMembers}
        onSaveProject={handleSaveProject}
        onDeleteProject={(id) => {
          setProjects(
            projects.filter((p) => p.id !== id),
            {
              type: "delete",
              payload: projects.find((p) => p.id === id)!,
              description: "Deleted project",
            },
          );
        }}
        hasPermission={hasPermission}
      />

      {/* Global Modal Rendering */}
      {activeModal?.type === "CLIENT_FORM" && (
        <ClientFormModal
          isOpen={true}
          onClose={closeModal}
          onSave={handleSaveClient}
          client={activeModal.props?.client || null}
          onSetDirty={() => {}}
          customFields={customFields}
        />
      )}
      {startPrompt && !activeModal && clients.some((c) => c.id === startPrompt.clientId) && (
        <StartProjectPrompt
          client={clients.find((c) => c.id === startPrompt.clientId)!}
          reason={startPrompt.reason}
          onClose={() => setStartPrompt(null)}
          onStart={(service) => {
            const id = startPrompt.clientId;
            setStartPrompt(null);
            openModal("PROJECT_FORM", { project: null, prefillClientId: id, prefillServiceId: service?.id });
          }}
        />
      )}
      {activeModal?.type === "PROJECT_FORM" && (
        <ProjectFormModal
          isOpen={true}
          onClose={closeModal}
          onSave={handleSaveProject}
          project={activeModal.props?.project || null}
          clients={clients}
          teamMembers={teamMembers}
          onSetDirty={() => {}}
          customFields={customFields}
          prefillClientId={activeModal.props?.prefillClientId}
          prefillServiceId={activeModal.props?.prefillServiceId}
          currentUserId={currentUser?.id}
          onAddClientPlans={(items) => setClientPlans((prev) => [...prev, ...items])}
        />
      )}
      {activeModal?.type === "CAMPAIGN_FORM" && (
        <CampaignFormModal
          isOpen={true}
          onClose={closeModal}
          onSave={handleSaveCampaign}
          campaign={activeModal.props?.campaign || null}
          clients={clients}
          appSettings={appSettings}
          onGenerateInsights={async () => {}}
          onSetDirty={() => {}}
          prefillClientId={activeModal.props?.prefillClientId}
        />
      )}
      {activeModal?.type === "INVOICE_FORM" && (
        <InvoiceFormModal
          isOpen={true}
          onClose={closeModal}
          onSave={handleSaveInvoice}
          invoice={activeModal.props?.invoice || null}
          clients={(activeModal.props?.client ? [activeModal.props.client] : billableClients).map((c: Client) =>
            advanceAlreadyBilled(c.id, activeModal.props?.invoice?.id) ? { ...c, advanceAmount: 0 } : c,
          )}
          prefillFromClient={
            activeModal.props?.client
              ? advanceAlreadyBilled(activeModal.props.client.id, activeModal.props?.invoice?.id)
                ? { ...activeModal.props.client, advanceAmount: 0 }
                : activeModal.props.client
              : null
          }
          getNextInvoiceNumber={() => {
            // Must match the scheme in handleSaveInvoice: "YYYY-YY/NNN", reset each FY.
            const now = new Date();
            const y = now.getFullYear();
            const fyStart = now.getMonth() >= 3 ? y : y - 1;
            const prefix = `${fyStart}-${String((fyStart + 1) % 100).padStart(2, '0')}/`;
            let maxSeq = 0;
            invoices.forEach((i) => {
              if (typeof i.invoiceNumber === 'string' && i.invoiceNumber.startsWith(prefix)) {
                const seq = parseInt(i.invoiceNumber.slice(prefix.length), 10);
                if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
              }
            });
            return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
          }}
          appSettings={appSettings}
          onSetDirty={() => {}}
        />
      )}
      {activeModal?.type === "AUDIT_FORM" &&
        (activeModal.props?.lead ? (
          <AuditFormModal
            isOpen={true}
            onClose={closeModal}
            onSave={handleSaveAuditRecord}
            lead={activeModal.props.lead}
            existingAuditRecord={activeModal.props?.auditRecord}
            currentUser={currentUser}
            onGenerateAiReport={async () => {}}
            onSetDirty={() => {}}
          />
        ) : (
          <AuditRequestFormModal
            isOpen={true}
            onClose={closeModal}
            onSave={handleSaveAudit}
            auditRequest={activeModal.props?.auditRequest || null}
            clients={clients}
            onSetDirty={() => {}}
          />
        ))}
      {activeModal?.type === "AUDIT_REPORT" &&
        activeModal.props?.auditRecord && (
          <AuditReportModal
            isOpen={true}
            onClose={closeModal}
            auditRecord={activeModal.props.auditRecord}
            lead={
              activeModal.props?.lead || {
                name: "Unknown",
                companyName: "",
                email: "",
              }
            }
            onEditAudit={(lead) => {
              closeModal();
              openModal("AUDIT_FORM", { lead });
            }}
            onSend={() =>
              handleSendAuditReport(
                activeModal.props?.lead || {
                  name: "Unknown",
                  companyName: "",
                  email: "",
                },
                activeModal.props.auditRecord,
              )
            }
            currentUser={currentUser}
          />
        )}
      {activeModal?.type === "TASK_FORM" && (
        <TaskFormModal
          isOpen={true}
          onClose={closeModal}
          onSave={handleSaveTask}
          onDelete={(id) => {
            if (currentUid) deleteTaskFromCloud(currentUid, id);
            setTasks(
              tasks.filter((t) => t.id !== id),
              {
                type: "delete",
                payload: tasks.find((t) => t.id === id)!,
                description: "Deleted task",
              },
            );
            closeModal();
          }}
          task={activeModal.props?.task || null}
          projects={projects}
          leads={leads}
          clients={clients}
          teamMembers={teamMembers}
          currentUser={currentUser}
          onSetDirty={() => {}}
          showToast={handleToast}
          overrideZIndex="z-[1060]"
          defaultLink={activeModal.props?.defaultLink || null}
        />
      )}
      {activeModal?.type === "EMAIL_COMPOSE" && (
        <EmailComposeModal
          isOpen={true}
          onClose={closeModal}
          onSaveEmail={handleSaveEmail}
          initialEmail={activeModal.props?.initialEmail}
          currentUserName={currentUser?.name || ""}
          currentUserEmail={currentUser?.email || ""}
          onSetDirty={() => {}}
          emailTemplates={emailTemplates}
        />
      )}
      {activeModal?.type === "VIEW_EMAIL" &&
        activeModal.props?.emailMessage && (
          <ViewEmailModal
            isOpen={true}
            onClose={closeModal}
            emailMessage={activeModal.props.emailMessage}
          />
        )}
      {activeModal?.type === "SEND_INVOICE" && activeModal.props?.invoice && (
        <SendInvoiceModal
          isOpen={true}
          onClose={closeModal}
          onSend={handleSendInvoice}
          onOpenPdf={(inv) => openModal("INVOICE_BILL_VIEW", { invoice: inv })}
          invoice={activeModal.props.invoice}
          client={
            clients.find((c) => c.id === activeModal.props.invoice.clientId) ||
            null
          }
          appSettings={appSettings}
        />
      )}
      {activeModal?.type === "INVOICE_BILL_VIEW" &&
        activeModal.props?.invoice && (
          <InvoiceBillModal
            isOpen={true}
            onClose={closeModal}
            invoice={activeModal.props.invoice}
            client={clients.find(
              (c) => c.id === activeModal.props.invoice.clientId,
            )}
            appSettings={appSettings}
            onMarkSent={(invoiceId) =>
              setInvoices((prev) =>
                prev.map((i) =>
                  i.id === invoiceId && i.status !== "Paid"
                    ? { ...i, status: "Sent" as InvoiceStatus }
                    : i,
                ),
              )
            }
          />
        )}
      {activeModal?.type === "LEAD_FORM" && (
        <LeadFormModal
          clients={clients}
          isOpen={true}
          onClose={closeModal}
          onSave={(lead) => {
            if (activeModal.props?.lead && activeModal.props.lead.id) {
              setLeads(
                leads.map((l) => (l.id === lead.id ? lead : l)),
                {
                  type: "update",
                  payload: { old: activeModal.props.lead, new: lead },
                  description: `Updated lead "${lead.name}"`,
                },
              );
              logActivity({ actionType: "UPDATE_LEAD", entityType: "Lead", entityId: lead.id, entityName: lead.name, details: `Edited lead "${lead.name}"` });
            } else {
              setLeads([lead, ...leads], {
                type: "create",
                payload: lead,
                description: `Created lead "${lead.name}"`,
              });
              logActivity({ actionType: "CREATE_LEAD", entityType: "Lead", entityId: lead.id, entityName: lead.name, details: `Created lead "${lead.name}"` });
            }
            closeModal();
          }}
          lead={activeModal.props?.lead || null}
          teamMembers={teamMembers}
          onSetDirty={() => {}}
          customFields={customFields}
        />
      )}
      {activeModal?.type === "EXPENSE_FORM" && (
        <ExpenseFormModal
          isOpen={true}
          onClose={closeModal}
          onSave={handleSaveExpense}
          expense={activeModal.props?.expense || null}
          projects={projects}
          appSettings={appSettings}
          onSetDirty={() => {}}
        />
      )}
      {activeModal?.type === "PAYMENT_FORM" && (
        <PaymentFormModal
          isOpen={true}
          onClose={closeModal}
          onSave={handleRecordPayment}
          invoices={invoices}
          clients={clients}
          appSettings={appSettings}
          prefillInvoiceId={activeModal.props?.prefillInvoiceId}
          onSetDirty={() => {}}
        />
      )}
      {activeModal?.type === "FOLLOW_UP" && activeModal.props?.lead && (
        <FollowUpFormModal
          isOpen={true}
          onClose={closeModal}
          onSave={(formData, leadId) => {
            handleSaveFollowUp(formData, leadId);
            closeModal();
          }}
          leadName={activeModal.props.lead.name}
          leadId={activeModal.props.lead.id}
          onSetDirty={() => {}}
          initialNote={activeModal.props.initialNote}
        />
      )}
      {activeModal?.type === "TEAM_MEMBER_HR_FORM" && (
        <TeamMemberHRFormModal
          isOpen={true}
          onClose={closeModal}
          member={activeModal.props?.member || null}
          onSave={(m) => {
            setTeamMembers((prev) => {
              const exists = prev.find((tm) => tm.id === m.id);
              if (exists) return prev.map((tm) => (tm.id === m.id ? m : tm));
              return [...prev, { ...m, id: `tm-${Date.now()}` }];
            });
            closeModal();
          }}
          roleDefinitions={roleDefinitions}
          onSetDirty={() => {}}
        />
      )}
      {activeModal?.type === "LEAVE_REQUEST_FORM" && (
        <TeamActionModal
          isOpen={true}
          onClose={closeModal}
          mode="LEAVE_FORM"
          leaveRequestToEdit={activeModal.props?.leaveRequest || null}
          onSaveLeaveRequest={handleSaveLeaveRequest}
          currentUserId={currentUser?.id}
          currentUserName={currentUser?.name}
          onSetDirty={() => {}}
        />
      )}
      {activeModal?.type === "MARK_ATTENDANCE" && (
        <MarkAttendanceModal
          isOpen={true}
          onClose={closeModal}
          teamMembers={teamMembers}
          onSaveAttendance={(record) => {
            // Attendance is stored one record per date. Replace the existing
            // record for that date instead of appending a duplicate.
            setDailyAttendanceRecords((prev) => {
              const exists = prev.some((r) => r.date === record.date);
              return exists
                ? prev.map((r) => (r.date === record.date ? record : r))
                : [...prev, record];
            });
            closeModal();
          }}
        />
      )}
      {activeModal?.type === "APPROVE_LEAVES" && (
        <ApproveLeavesModal
          isOpen={true}
          onClose={closeModal}
          pendingRequests={leaveRequests.filter((l) => l.status === "Pending")}
          onUpdateLeaveStatus={handleUpdateLeaveStatus}
        />
      )}
      {activeModal?.type === "UPLOAD_HR_DOC" && (
        <UploadHRDocumentModal
          isOpen={true}
          onClose={closeModal}
          teamMembers={teamMembers}
          onSave={handleSaveHRDocument}
          defaults={activeModal.props?.defaults}
          onSetDirty={() => {}}
        />
      )}
      {activeModal?.type === "SCHEDULE_EXIT_INTERVIEW" && (
        <ScheduleExitInterviewModal
          isOpen={true}
          onClose={closeModal}
          teamMembers={teamMembers}
          onSchedule={handleScheduleExitInterview}
        />
      )}
      {activeModal?.type === "ONBOARDING_CHECKLIST" &&
        activeModal.props?.member && (
          <OnboardingChecklistModal
            isOpen={true}
            onClose={closeModal}
            member={activeModal.props.member}
            onSave={(updatedMember) => {
              setTeamMembers((prev) =>
                prev.map((m) =>
                  m.id === updatedMember.id ? updatedMember : m,
                ),
              );
              closeModal();
            }}
          />
        )}
      {activeModal?.type === "EXIT_CHECKLIST" && activeModal.props?.member && (
        <ExitChecklistModal
          isOpen={true}
          onClose={closeModal}
          member={activeModal.props.member}
          onSave={(updatedMember) => {
            setTeamMembers((prev) =>
              prev.map((m) => (m.id === updatedMember.id ? updatedMember : m)),
            );
            closeModal();
          }}
        />
      )}
      {activeModal?.type === "PAYSLIP" &&
        activeModal.props?.payrollRecord &&
        activeModal.props?.member && (
          <PayslipModal
            isOpen={true}
            onClose={closeModal}
            payrollRecord={activeModal.props.payrollRecord}
            member={activeModal.props.member}
            appSettings={appSettings}
          />
        )}
      {activeModal?.type === "PROCESS_SALARY" &&
        activeModal.props?.payrollRecord &&
        activeModal.props?.member && (
          <ProcessSalaryModal
            isOpen={true}
            onClose={closeModal}
            payrollRecord={activeModal.props.payrollRecord}
            member={activeModal.props.member}
            onConfirm={() => {
              setPayrollRecords((prev) => {
                const exists = prev.find(
                  (r) => r.id === activeModal.props.payrollRecord.id,
                );
                const updated = {
                  ...activeModal.props.payrollRecord,
                  status: "Processed" as const,
                };
                if (exists)
                  return prev.map((r) => (r.id === updated.id ? updated : r));
                return [...prev, updated];
              });
              closeModal();
            }}
          />
        )}
      {activeModal?.type === "PERFORMANCE_REVIEW" &&
        activeModal.props?.employee && (
          <PerformanceReviewModal
            isOpen={true}
            onClose={closeModal}
            employee={activeModal.props.employee}
            currentUser={currentUser}
            existingReview={activeModal.props.existingReview}
            onSave={handleSavePerformanceReview}
            onSetDirty={() => {}}
          />
        )}
      {activeModal?.type === "TEAM_MEMBER_HR_DETAIL" &&
        activeModal.props?.member && (
          <TeamMemberHRDetailModal
            isOpen={true}
            onClose={closeModal}
            member={activeModal.props.member}
            onEdit={(m) => openModal("TEAM_MEMBER_HR_FORM", { member: m })}
            roleDefinitions={roleDefinitions}
            leaveRequests={leaveRequests.filter(
              (r) => r.memberId === activeModal.props.member.id,
            )}
            projects={projects.filter((p) =>
              p.teamIds.includes(activeModal.props.member.id),
            )}
            dailyAttendanceRecords={dailyAttendanceRecords}
          />
        )}
      {activeModal?.type === "PROPOSAL_FORM" && (!activeModal.props?.proposal || activeModal.props.proposal.design) && (
        <ProposalBuilderModal
          isOpen={true}
          onClose={closeModal}
          proposal={activeModal.props?.proposal || null}
          clients={clients}
          leads={leads}
          prefillClientId={activeModal.props?.prefillClientId}
          nextNumber={nextProposalNumber()}
          onSave={handleUpsertProposal}
        />
      )}
      {activeModal?.type === "PROPOSAL_FORM" && activeModal.props?.proposal && !activeModal.props.proposal.design && (
        <ProposalFormModal
          isOpen={true}
          onClose={closeModal}
          onSave={handleSaveProposal}
          proposal={activeModal.props?.proposal || null}
          clients={clients}
          leads={leads}
          prefillClientId={activeModal.props?.prefillClientId}
          getNextProposalNumber={() => `PROP-${Date.now()}`}
        />
      )}
      {activeModal?.type === "CUSTOM_FIELD_FORM" && (
        <CustomFieldFormModal
          isOpen={true}
          onClose={closeModal}
          onSave={handleSaveCustomField}
          fieldToEdit={activeModal.props?.field || null}
        />
      )}
      {activeModal?.type === "KICKOFF_FORM" && activeModal.props?.clientId && (
        <KickoffFormModal
          isOpen={true}
          onClose={closeModal}
          onSave={(data) => {
            setOnboardingKickoffData((prev) => {
              const exists = prev.find((d) => d.clientId === data.clientId);
              if (exists)
                return prev.map((d) =>
                  d.clientId === data.clientId ? data : d,
                );
              return [...prev, data];
            });
            closeModal();
          }}
          existingData={activeModal.props.existingData}
          clientId={activeModal.props.clientId}
          clients={clients}
          onSetDirty={() => {}}
        />
      )}
      {activeModal?.type === "SEND_PROPOSAL" && activeModal.props?.proposal && (
        <SendProposalModal
          isOpen={true}
          onClose={closeModal}
          onSend={(_clientId, emailData) =>
            handleSendProposal(activeModal.props.proposal, emailData)
          }
          proposal={activeModal.props.proposal}
          client={
            clients.find((c) => c.id === activeModal.props.proposal.clientId) ||
            leads.find((l) => l.id === activeModal.props.proposal.clientId) ||
            null
          }
        />
      )}
      {activeModal?.type === "CAMPAIGN_REPORT" &&
        activeModal.props?.campaign && (
          <CampaignReportModal
            isOpen={true}
            onClose={closeModal}
            campaign={activeModal.props.campaign}
            appSettings={appSettings}
          />
        )}
      {activeModal?.type === "CALENDAR_EVENT_DETAIL" &&
        activeModal.props?.date && (
          <CalendarEventDetailModal
            isOpen={true}
            onClose={closeModal}
            date={activeModal.props.date}
            events={activeModal.props.events}
            projects={projects}
            setCurrentView={setCurrentView}
            setSelectedProjectForDetail={setSelectedProject}
            handleViewAuditDetail={(a) =>
              openModal("AUDIT_REPORT", { auditRecord: a })
            }
            onOpenInvoiceModal={(i) =>
              openModal("INVOICE_FORM", { invoice: i })
            }
            onOpenLeadModal={(l) => openModal("LEAD_FORM", { lead: l })}
          />
        )}
      {activeModal?.type === "TIME_LOG_FORM" && (
        <TimeLogFormModal
          isOpen={true}
          onClose={closeModal}
          onSave={(log) => {
            /* ... */ closeModal();
          }}
          timeLog={activeModal.props?.timeLog || null}
          projects={projects}
          tasks={allTasks}
          teamMembers={teamMembers}
          currentUserId={currentUser.id}
          defaultProjectId={activeModal.props?.projectId}
          defaultTaskId={activeModal.props?.taskId}
          onSetDirty={() => {}}
        />
      )}
      {activeModal?.type === "IMPORT_CONFIRMATION" &&
        activeModal.props?.summary && (
          <ImportConfirmationModal
            isOpen={true}
            onClose={closeModal}
            onConfirmImport={activeModal.props.onConfirmImport}
            summary={activeModal.props.summary}
          />
        )}
      {activeModal?.type === "CONFIRMATION" && (
        <ConfirmationModal
          isOpen={true}
          onClose={closeModal}
          onConfirm={() => {
            if (activeModal.props?.onConfirm) {
              activeModal.props.onConfirm();
            }
            closeModal();
          }}
          title={activeModal.props?.title}
          message={activeModal.props?.message}
          confirmLabel={activeModal.props?.confirmLabel}
          cancelLabel={activeModal.props?.cancelLabel}
          variant={activeModal.props?.variant}
          overrideZIndex={activeModal.props?.overrideZIndex}
        />
      )}
      {activeModal?.type === "SOP_FORM" && (
        <SOPFormModal
          isOpen={true}
          onClose={closeModal}
          onSave={handleSaveSOP}
          sop={activeModal.props?.sop || null}
        />
      )}
      {activeModal?.type === "CLIENT_REPORT_GENERATOR" &&
        activeModal.props?.client && (
          <ClientReportModal
            isOpen={true}
            onClose={closeModal}
            client={activeModal.props.client}
            projects={projects.filter(
              (p) => p.clientId === activeModal.props.client.id,
            )}
            tasks={allTasks.filter((t) => {
              const project = projects.find((p) => p.id === t.projectId);
              return (
                project && project.clientId === activeModal.props.client.id
              );
            })}
            campaigns={campaigns}
            appSettings={appSettings}
            onOpenEmailCompose={(emailData) => {
              closeModal();
              setTimeout(
                () =>
                  openModal("EMAIL_COMPOSE", {
                    initialEmail: {
                      recipientEmail: emailData.to,
                      subject: emailData.subject,
                      body: emailData.body,
                    },
                  }),
                100,
              );
            }}
          />
        )}
    </div>
  );
};
