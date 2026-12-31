
import React from 'react';

export type DateRange = {
  startDate: Date | null;
  endDate: Date | null;
};

// Part L (L1): a property / treatment / course / product tag, defined per client.
export interface InterestTag {
    id: string;
    name: string;      // shown everywhere
    code?: string;     // optional short code
    color: string;     // hex, for the badge
    active: boolean;    // archived tags (active:false) stay on old leads, not offered for new ones
    /** L1-c: a lead whose source / campaign / name contains any of these words gets this tag automatically. */
    matchKeywords?: string[];
}

// --- Core Types ---
export type View = 'DASHBOARD' | 'CLIENTS' | 'INVOICES' | 'LEADS' | 'LEAD_DETAIL' | 'TEAM' | 'TEAM_MEMBER_DETAIL' | 'EXPENSES' | 'MARKETING_AUDITS' | 'AUDIT_DETAIL' | 'ADMIN_PANEL' | 'CALENDAR' | 'TIME_LOGS' | 'ONBOARDING' | 'CAMPAIGN_ANALYTICS' | 'CAMPAIGNS' | 'USER_PROFILE' | 'INTEGRATIONS' | 'COMMUNICATION' | 'LEAVES' | 'HR_MODULE' | 'FINANCE' | 'CLIENT_DETAIL' | 'PROJECT_DETAIL' | 'PROJECTS' | 'TASKS' | 'MY_TASKS' | 'SOP_LIBRARY' | 'AUDITS' | 'TOOLS' | 'PACKAGE_BUILDER';

export type FeatureKey = 'dashboard' | 'leads' | 'clients' | 'projects' | 'tasks' | 'projectTasks' | 'invoices' | 'expenses' | 'finance' | 'hrModule' | 'leaves' | 'calendar' | 'communication' | 'userProfile' | 'adminPanel' | 'adminUsers' | 'adminRoles' | 'adminSettings' | 'adminData' | 'marketingAudits' | 'leadAudit' | 'timeTracking' | 'notifications' | 'sopLibrary' | 'onboarding' | 'campaigns' | 'integrations' | 'tools' | 'adminTimeLogs' | 'auditDetail';
export type PermissionAction = 'canView' | 'canCreate' | 'canEdit' | 'canDelete' | 'canUpdateStatus' | 'canConvert' | 'canAssignTeam' | 'canMarkComplete' | 'canAssignSelf' | 'canAssignOthers' | 'canSend' | 'canManageRecurring' | 'canViewHRModule' | 'canManageHRMembers' | 'canMarkAttendance' | 'canViewOwnLeave' | 'canRequestLeave' | 'canCancelOwnLeave' | 'canViewAllLeave' | 'canManageLeaveRequests' | 'canManageDrafts' | 'canDeleteEmails' | 'canUpdateProfile' | 'canManage' | 'canConductAudit' | 'canViewAuditReport' | 'canLogTime' | 'canViewOwnTime' | 'canEditOwnTime' | 'canDeleteOwnTime' | 'canViewAllTime' | 'canManageAllTimeLogs' | 'canViewNotifications' | 'canManageProposals' | 'canManageKickoffForms' | 'canGenerateReport';

export interface AppFeaturePermission {
    featureKey: FeatureKey;
    featureName: string;
    availablePermissions: { action: PermissionAction; label: string }[];
    currentPermissions: PermissionFlags;
}

export type PermissionFlags = Partial<Record<PermissionAction, boolean>>;

export interface RoleDefinition {
    id: string;
    name: string;
    description?: string;
    permissions: AppFeaturePermission[];
    isSystemRole?: boolean;
}

export type TeamMemberRole = 'Admin' | 'Manager' | 'Strategist' | 'Designer' | 'Developer' | 'Member';

export type HRStatus = 'Active' | 'Resigned' | 'On Leave' | 'Probation' | 'Contract' | 'Terminated';
export const hrStatuses: HRStatus[] = ['Active', 'Resigned', 'On Leave', 'Probation', 'Contract', 'Terminated'];

export interface TeamMember {
    id: string;
    name: string;
    email: string;
    role: TeamMemberRole;
    roleId?: string; // Links to RoleDefinition
    dateJoined: string; // ISO
    profilePictureUrl?: string;
    hrStatus?: HRStatus;
    jobTitle?: string;
    department?: string;
    monthlySalary?: number;
    password?: string; // Conceptual
    phoneNumber?: string;
    hrNotes?: string;
    onboardingChecklist?: OnboardingChecklist;
    exitChecklist?: ExitChecklist;
    exitDate?: string; // ISO
    reasonForExit?: string;
    exitInterviewScheduledAt?: string; // ISO datetime
    exitInterviewNotes?: string;
}

// --- Lead & Client ---
export type LeadStatus = 'New Lead' | 'Contacted' | 'Audit in Progress' | 'Proposal Sent' | 'Negotiation' | 'Closed Won' | 'Closed Lost';
export const leadStatuses: LeadStatus[] = ['New Lead', 'Contacted', 'Audit in Progress', 'Proposal Sent', 'Negotiation', 'Closed Won', 'Closed Lost'];
export const allLeadStatusesForSystem: LeadStatus[] = ['New Lead', 'Contacted', 'Audit in Progress', 'Proposal Sent', 'Negotiation', 'Closed Won', 'Closed Lost'];
export const KANBAN_STAGE_ORDER: LeadStatus[] = ['New Lead', 'Contacted', 'Audit in Progress', 'Proposal Sent', 'Negotiation', 'Closed Won'];

export type LeadViewMode = 'List' | 'Kanban';
export type OnboardingInterestLevel = 'High' | 'Medium' | 'Low' | 'Not Discussed';
export const onboardingInterestLevels: OnboardingInterestLevel[] = ['High', 'Medium', 'Low', 'Not Discussed'];

export type LeadType = 'D2C' | 'General';
export const leadTypes: LeadType[] = ['D2C', 'General'];

export interface Lead {
    id: string;
    name: string;
    email: string;
    clientId?: string; // which client this lead belongs to (for the client portal); empty = agency's own lead
    leadType?: LeadType; // 'D2C' shows e-commerce fields; 'General' shows service-business fields
    phone?: string;
    address?: string; // area / city / address of the lead (also shown in the client portal)
    companyName?: string;
    source?: string;
    status: LeadStatus;
    dateAdded: string; // ISO
    notes?: string;
    website?: string;
    
    // D2C Specific Fields
    instagramHandle?: string;
    revenueBand?: string; // <$10k, $10k-$50k, $50k+
    adStatus?: 'Active' | 'Inactive';
    techStack?: string[]; // Klaviyo, Shopify, etc.
    outreachAngle?: string;
    offerSent?: string;
    
    // Extended Digital Marketing Agency Insights
    primaryGoal?: string;
    keyCompetitors?: string;
    marketingChannels?: string[];
    targetAudience?: string;
    brandTone?: string;
    trackingHealth?: 'Verified' | 'Issues Detected' | 'Not Installed' | 'Unknown';
    adLibraryLink?: string;
    
    estimatedBudget?: string; // Kept for backward compatibility but mapped to revenueBand conceptually in UI
    serviceInterest?: string[] | string; // Array or comma-sep string
    lastContactedDate?: string; // ISO
    nextFollowUpDateTime?: string; // ISO
    tags?: string[];
    /** Part L (L1): which property / treatment / course / product this lead is for.
     *  Holds InterestTag ids (usually one). Label varies by business type. */
    interestTags?: string[];
    priority?: 'Hot' | 'Warm' | 'Cold'; // lead temperature, set from the client portal
    hasDigitalPresence?: boolean;
    onboardingInterest?: OnboardingInterestLevel;
    preferredOnboardingDate?: string; // ISO
    internalOnboardingNotes?: string;
    assignedToUserId?: string;
    auditRecordId?: string;
    /** Answers from the website's Free Business Check-up (techinfigo.com/checkup). Used to pre-fill the proposal. */
    checkup?: LeadCheckup;
    manualCompletionMarkers?: Record<string, boolean>;
    emailHistory?: any[]; // Placeholder
    followUpHistory?: FollowUpLogItem[];
    customFieldValues?: { [key: string]: any };
    /**
     * Portal lead details (per business type): e.g. clinic appointment date,
     * real-estate budget/BHK. Set by the client in the portal and carried on the
     * lead so it round-trips safely (a second home alongside the portal's own
     * durable store) and the appointment can't be lost.
     */
    details?: Record<string, string>;
    /** Client-CRM Step 2: the client's 5-stage pipeline id
     * (new/contacted/interested/converted/lost), for leads on the v2 stage model.
     * clientStageAt = when it last changed (latest-wins). lostReason = required
     * reason when a client lead is marked lost. */
    clientStage?: string;
    clientStageAt?: string;
    lostReason?: string;
}

/** Step 11A: a lead moved to Trash — kept recoverable for 30 days, then auto-purged. */
export interface TrashedLead {
    lead: Lead;
    deletedAt: number; // ms epoch
    deletedBy?: string; // who deleted it (agency user)
}

export interface LeadCheckup {
    biz: string;
    customerWord: string;
    /** Value of one customer in ₹ (coaching: yearly fee). */
    value: number;
    score: number;
    /** Problem titles, matching the proposal builder's list. */
    problems: string[];
    /** Proposal service keys: website, gbp, growth, seo, social, ads. */
    services: string[];
    estimate?: { enquiries: number; low: number; high: number };
    /** Monthly ad budget they picked (₹, middle of the range). */
    adBudget?: number;
    /** New customers a month they want. */
    goal?: number;
    /** Wants to start now. */
    hot?: boolean;
}

export interface FollowUpLogItem {
    id: string;
    note: string;
    timestamp: string;
    nextFollowUpDateTime?: string;
    followUpType?: FollowUpType;
    isHighPriority?: boolean;
    addedByUserId: string;
    addedByUserName: string;
}
export type FollowUpType = 'Call' | 'Email' | 'Meeting' | 'Other';
export const followUpTypes: FollowUpType[] = ['Call', 'Email', 'Meeting', 'Other'];

export type ServiceBillingType = 'One-Time' | 'Monthly' | 'Quarterly' | 'Annual';
export const serviceBillingTypes: ServiceBillingType[] = ['One-Time', 'Monthly', 'Quarterly', 'Annual'];

/** A single agreed service line on a client's contract. This is the deal scope
 *  decided at onboarding — what will be delivered, at what price, and how often. */
/** An existing client is interested in another service (upsell). */
export type OpportunityStage = 'Interested' | 'Quote sent' | 'Won' | 'Lost';
export const opportunityStages: OpportunityStage[] = ['Interested', 'Quote sent', 'Won', 'Lost'];

export interface Opportunity {
    id: string;
    clientId: string;
    service: string;
    amount: number;
    billingType: ServiceBillingType;
    stage: OpportunityStage;
    followUpDate?: string; // ISO date-time
    notes?: string;
    createdAt: string; // ISO
    updatedAt: string; // ISO
    closedAt?: string; // ISO, when Won or Lost
}

/** Client planning calendar: posts, reels, ads, shoots, meetings for one client. */
export type PlanKind = 'Post' | 'Reel' | 'Story' | 'Ad' | 'Shoot' | 'Meeting' | 'Other';
export const planKinds: PlanKind[] = ['Post', 'Reel', 'Story', 'Ad', 'Shoot', 'Meeting', 'Other'];
/** 'Idea' shows as "Planned" and 'Done' as "Done" for shoots/meetings; content shows Idea → Making → Approved → Posted. */
export type PlanStatus = 'Idea' | 'Making' | 'Approved' | 'Done';
export interface ClientPlanItem {
    id: string;
    clientId: string;
    date: string; // YYYY-MM-DD
    time?: string; // HH:MM, optional
    kind: PlanKind;
    title: string;
    platforms?: string[];
    status: PlanStatus;
    /** Canva / Drive link the client sees in their portal to approve. */
    previewUrl?: string;
    /** Link to the live post after it is published (Instagram / YouTube / FB). Setting it marks the item Posted. */
    postUrl?: string;
    /** Client's note from the portal (approval comment or change request). */
    clientComment?: string;
    /** Client asked for a change in the portal and it is not done yet. */
    changeRequested?: boolean;
    notes?: string;
    /** Content fields shown in the client's portal content card. */
    hook?: string;
    script?: string;
    caption?: string;
    cta?: string;
    createdAt: string;
    updatedAt: string;
}

export interface AgreedService {
    id: string;
    name: string;
    cost: number;
    billingType: ServiceBillingType;
    notes?: string;
    startDate?: string; // H2: when the service started
    endDate?: string;   // H2: when it was stopped (blank = active)
}

/** H2/H3: a reminder that a bill still has to be made for a client's service. */
export interface BillReminder {
    id: string;
    serviceName: string;
    amount: number;
    gst: boolean;                 // true = GST bill, false = No GST / REC
    billingType: ServiceBillingType;
    advanceReceived?: number;     // money already taken (credit for this bill)
    dueDate: string;              // "bill to be made by" (ISO)
    createdAt: string;
    createdBy?: string;
    status: 'open' | 'done';
    lastMonth?: string;           // YYYY-MM already reminded (monthly auto-repeat)
}

/** H5: one append-only entry in a client's billing history. Never edited or
 *  deleted by hand; corrections are added as new entries. */
export interface BillingEvent {
    id: string;
    at: string;                                                   // ISO timestamp
    by?: string;                                                  // who did it (user name)
    kind: 'doc-type-changed' | 'service-started' | 'service-stopped';
    text: string;                                                 // human line, e.g. "GST Invoice → No GST"
    note?: string;                                                // short reason (document-type change)
    /** For doc-type-changed: the type BEFORE this change, so the 90-day "changed" badge can show it. */
    prevDocType?: ClientDocumentType;
}

export type CredentialLoginType = 'Gmail Login' | 'Email + Password' | 'Phone / OTP' | 'Username + Password' | 'Other';
export const credentialLoginTypes: CredentialLoginType[] = ['Gmail Login', 'Email + Password', 'Phone / OTP', 'Username + Password', 'Other'];

/** A single stored access credential for a client asset (hosting, email, CMS...).
 *  NOTE: stored as plain text — this is a convenience vault, not encrypted storage. */
export interface AccessCredential {
    id: string;
    label: string;
    loginType: CredentialLoginType;
    username?: string;
    password?: string;
    phone?: string;
    securityQuestion?: string;
    securityAnswer?: string;
    dob?: string;
    url?: string;
    notes?: string;
    handedOver?: boolean;
    handedOverDate?: string;
}

export type PaymentMode = 'Cash' | 'UPI' | 'Bank Transfer' | 'Cheque';
export const paymentModes: PaymentMode[] = ['Cash', 'UPI', 'Bank Transfer', 'Cheque'];

export type ClientDocumentType = 'GST Invoice' | 'Bill of Supply' | 'No Document';
export const clientDocumentTypes: ClientDocumentType[] = ['GST Invoice', 'Bill of Supply', 'No Document'];

export interface Client {
    id: string;
    name: string;
    companyName?: string;
    email: string;
    phone?: string;
    address?: string;
    dateAdded: string; // ISO string
    website?: string;
    industry?: string;
    tags?: string[];
    primaryContactName?: string;
    primaryContactEmail?: string;
    clientNotes?: string;
    gstin?: string;
    /** Billing preferences. Optional so existing records keep working; readers should
     *  default to 'GST Invoice' / invoiceRequired = true (see selectors/clientBilling). */
    paymentMode?: PaymentMode;
    documentType?: ClientDocumentType;
    invoiceRequired?: boolean;
    internalNotes?: string;
    /** Advance / token money taken at onboarding, before any invoice exists.
     *  Pre-fills the Advance Received field when an invoice is later created. */
    advanceAmount?: number;
    advancePaymentMode?: PaymentMode;
    advanceReceivedDate?: string; // ISO
    advanceNotes?: string;
    /** Services & pricing agreed at onboarding (the contract scope). */
    agreedServices?: AgreedService[];
    /** H3: open "Bill to make" reminders for this client. */
    billReminders?: BillReminder[];
    /** H5: append-only billing history (document-type changes, services started/stopped).
     *  Bills and payments are NOT duplicated here — they are read live from invoices/payments. */
    billingHistory?: BillingEvent[];
    /** Part L (L1): this client's property / treatment / course / product tags.
     *  Managed in Client Settings. Archived tags stay on old leads but aren't offered for new ones. */
    interestTagDefs?: InterestTag[];
    /** Part M (M2): which powers the Client Admin may manage themselves.
     *  key → true means "Client Admin can manage"; missing/false means "Only Techinfigo". */
    delegatedPowers?: Record<string, boolean>;
    /** #4 Lead powers (leadPowersV1): per-role power overrides the admin sets in the
     *  Access screen. role -> { permKey -> bool }. Empty/missing = use the role preset
     *  (no change). Only overridden keys are stored; the portal layers these at login. */
    rolePerms?: Record<string, Record<string, boolean>>;
    /** #4 Stage 2 (leadPowersV1): per-role allowed pipeline stage ids. role -> [stageId].
     *  Empty/missing = all stages (no change). The portal filters leads to these stages. */
    roleStages?: Record<string, string[]>;
    /** Access credentials vault for handover (plain text — sensitive). */
    accessCredentials?: AccessCredential[];
    convertedFromLeadId?: string;
    /** Client portal (www.techinfigo.com/portal) access. The password lives only on the website, hashed. */
    portal?: { enabled: boolean; phone: string; since?: string; businessType?: string; team?: { name: string; phone: string; role?: 'manager' | 'sales' | 'reception' | 'siteteam' }[]; features?: string[]; limits?: { maxTeam?: number; maxSiteTeam?: number; callNumbers?: number }; automations?: { whatsappWelcome?: boolean; sourceSummary?: boolean; monthlyReport?: boolean } };
    /** Own brand (Techinfigo itself): projects, calendar and tasks work, but never billed
     *  and left out of revenue, client counts and health. */
    isInternal?: boolean;
    customFieldValues?: { [key: string]: any };
    profilePictureUrl?: string;
    healthStatus: 'Active' | 'Healthy' | 'At Risk';
    roi: {
      current: number;
      goal: number;
    };
    nextAction: {
      title: string;
      dueDate: string; // ISO string
    };
    recentActivity: {
      id: string;
      action: string;
      timestamp: string; // ISO string
      icon: 'audit' | 'payment' | 'campaign' | 'note';
    }[];
}

export interface ClientDocument {
    id: string;
    clientId: string;
    name: string;
    url: string; // or base64
    type: string;
    size: number;
    uploadDate: string;
}

// --- Projects & Tasks ---
export type ProjectStatus = 'Backlog' | 'Planning' | 'In Progress' | 'Review' | 'Blocked' | 'Done' | 'Completed' | 'On Hold' | 'Cancelled';
export const projectStatuses: ProjectStatus[] = ['Backlog', 'Planning', 'In Progress', 'Review', 'Blocked', 'Done', 'On Hold', 'Cancelled'];
export type ProjectPriority = 'Low' | 'Medium' | 'High' | 'Critical';
export const projectPriorities: ProjectPriority[] = ['Low', 'Medium', 'High', 'Critical'];
export type ProjectHealth = 'On Track' | 'At Risk' | 'Off Track';
export const projectHealths: ProjectHealth[] = ['On Track', 'At Risk', 'Off Track'];
export type BillingModel = 'Fixed' | 'Retainer' | 'Hourly';
export const billingModels: BillingModel[] = ['Fixed', 'Retainer', 'Hourly'];

export interface Milestone {
    id: string;
    title: string;
    dueDate?: string;
    completed: boolean;
}

export interface ProjectConnectors {
    ga4?: { propertyId?: string; measurementId?: string };
    gsc?: { siteUrl?: string };
    metaAds?: { adAccountId?: string };
    googleAds?: { customerId?: string };
}

export interface Project {
    id: string;
    name: string;
    clientId: string;
    clientName?: string;
    projectCode: string;
    type: string;
    description?: string;
    status: ProjectStatus;
    priority: ProjectPriority;
    health: ProjectHealth;
    managerId: string;
    teamIds: string[];
    assignedMemberIds?: string[]; // Alias for teamIds for compatibility
    startDate: string;
    dueDate?: string;
    deadline?: string; // Alias for dueDate
    dateAdded?: string;
    createdAt?: string;
    updatedAt?: string;
    budget?: {
        planned: number;
        actual: number;
        currency: string;
    };
    billingModel: BillingModel;
    tags?: string[];
    milestones: Milestone[];
    tasks: Task[];
    connectors: ProjectConnectors;
    customFieldValues?: { [key: string]: any };
    /** Monthly service: the template's tasks are added again each new month (lastMonth = YYYY-MM done). */
    recurring?: { template: string; lastMonth: string };
}

export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Critical';
export const taskPriorities: TaskPriority[] = ['Low', 'Medium', 'High', 'Critical'];
export type TaskWorkflowStatus = 'To Do' | 'In Progress' | 'Review' | 'Done' | 'Pending' | 'Blocked';
export const taskWorkflowStatuses: TaskWorkflowStatus[] = ['To Do', 'In Progress', 'Review', 'Done', 'Blocked'];

export interface Subtask {
    id: string;
    title: string;
    done: boolean;
    createdAt: string;
    updatedAt?: string;
}

export interface Comment {
    id: string;
    author: string;
    text: string;
    createdAt: string;
}

export type ActivityType = 'creation' | 'edit' | 'status_change' | 'comment' | 'subtask_toggle' | 'attachment';

export interface Activity {
    id: string;
    type: ActivityType;
    at: string;
    message: string;
    meta?: any;
}

export interface TaskReminderPrefs {
    enabled: boolean;
    leadTime: '30m' | '2h' | '1d' | 'None' | null;
}

export interface TaskAttachment {
    id: string;
    name: string;
    size: number;
    type: string;
    url?: string;
}

export interface TaskLink {
    id: string;
    url: string;
}

export interface Task {
    id: string;
    title: string;
    description?: string;
    projectId?: string; // Optional if global task
    projectName?: string; // Display helper
    leadId?: string; // Optional if linked to a lead
    leadName?: string; // Display helper
    assignedMemberId?: string;
    assigneeName?: string; // Display helper
    status: TaskWorkflowStatus;
    completed: boolean; // Derived/synced with status='Done'
    priority?: TaskPriority;
    dueDate?: string; // ISO
    labels?: string[];
    subtasks?: Subtask[];
    comments?: Comment[];
    commentCount?: number;
    activityLog?: Activity[];
    watchers?: string[];
    reminderPrefs?: TaskReminderPrefs;
    attachments?: TaskAttachment[];
    attachmentCount?: number;
    links?: TaskLink[];
    linkCount?: number;
    createdAt?: string;
    updatedAt?: string;
    checklist?: Subtask[]; // Alias for subtasks
    lastReminderAt?: string;
    parentId?: string; // For subtasks promoted to tasks, or hierarchy
}

export interface TimeLog {
    id: string;
    projectId: string;
    taskId?: string;
    memberId: string;
    date: string; // YYYY-MM-DD
    hours: number;
    notes?: string;
    dateLogged?: string; // ISO
}

// --- Finance ---
export type InvoiceStatus = 'Draft' | 'Sent' | 'Paid' | 'Overdue' | 'Cancelled';
export type DiscountType = 'None' | 'Percentage' | 'Fixed';
export type RecurrenceFrequency = 'Weekly' | 'Monthly' | 'Quarterly' | 'Yearly';
export const recurrenceFrequencies: RecurrenceFrequency[] = ['Weekly', 'Monthly', 'Quarterly', 'Yearly'];

export interface ServiceItem {
    id: string;
    description: string;
    quantity: number;
    unitPrice: number;
    /** When true, this line is carried into auto-generated recurring invoices.
     *  Lets one invoice mix recurring (e.g. social media) and one-time (e.g.
     *  website) charges — only the recurring lines repeat. */
    isRecurring?: boolean;
    hsnSac?: string; // optional HSN/SAC code for GST
}

export interface Invoice {
    id: string;
    invoiceNumber: string;
    clientId: string;
    clientName?: string;
    issueDate: string; // ISO
    dueDate: string; // ISO
    sentDate?: string; // ISO
    status: InvoiceStatus;
    items: ServiceItem[];
    notes?: string;
    discountType?: DiscountType;
    discountValue?: number;
    taxRate?: number;
    /** When false, this is an internal record only (e.g. cash / non-GST client)
     *  and does NOT consume an official sequential invoice number, so the GST
     *  invoice sequence stays unbroken. Defaults to true (official). */
    isOfficial?: boolean;
    /** H1: the client's billing Document type at the moment this bill was made
     *  (GST Invoice / Bill of Supply / No Document), so old bills always show how
     *  they were billed even after the client's current setting changes. */
    documentTypeUsed?: ClientDocumentType;
    /** Advance / deposit taken before work started. Shown on the invoice and
     *  deducted from the total to give the balance due. */
    advanceAmount?: number;
    paymentInstructions?: string;
    paymentTerms?: string;
    isRecurring?: boolean;
    recurrenceFrequency?: RecurrenceFrequency;
    recurrenceEndDate?: string; // ISO
    parentInvoiceId?: string;
    parentOccurrenceDate?: string; // ISO
    activityLog?: { timestamp: string; action: string; actorName: string }[];
    currency?: string; // 'INR' | 'USD' | etc.
    /** When it was marked Paid by hand (no payment recorded for the rest). */
    paidDate?: string; // ISO
    /** 'payments' = recorded money covers it (set automatically); 'hand' = Mark as Paid. */
    paidBy?: 'payments' | 'hand';
}

export const calculateInvoiceGrandTotal = (invoice: Invoice): number => {
    const subTotal = invoice.items.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);
    let discount = 0;
    if (invoice.discountType === 'Percentage' && invoice.discountValue) {
        discount = subTotal * (invoice.discountValue / 100);
    } else if (invoice.discountType === 'Fixed' && invoice.discountValue) {
        discount = invoice.discountValue;
    }
    const afterDiscount = Math.max(0, subTotal - discount);
    const tax = invoice.taxRate ? afterDiscount * (invoice.taxRate / 100) : 0;
    return afterDiscount + tax;
};

export type ExpenseCategory = 'Software/Tools' | 'Office Supplies' | 'Travel' | 'Marketing' | 'Salaries' | 'Contractors' | 'Rent' | 'Utilities' | 'Other';
export const expenseCategories: ExpenseCategory[] = ['Software/Tools', 'Office Supplies', 'Travel', 'Marketing', 'Salaries', 'Contractors', 'Rent', 'Utilities', 'Other'];

export interface Expense {
    id: string;
    date: string; // ISO
    category: ExpenseCategory;
    description: string;
    amount: number;
    currency?: string; // 'INR' | 'USD' | etc.
    vendor?: string;
    projectId?: string;
    receiptUrl?: string;
}

export type PaymentMethod = 'UPI' | 'Bank Transfer' | 'Cash' | 'Cheque' | 'Credit Card' | 'Other';

export interface Payment {
    id: string;
    /** Invoice this payment is for. Empty when it was recorded on the client
     *  account (then it pays the oldest unpaid invoice first). */
    invoiceId: string;
    /** Set for client-account payments (no invoice picked). */
    clientId?: string;
    amount: number;
    paymentDate: string; // ISO
    paymentMethod: PaymentMethod;
    notes?: string;
    /** Which month's cycle this payment is for, as YYYY-MM (e.g. "2025-12"). Optional. */
    forMonth?: string;
    /** Which project / service / package this payment is for (name). Optional. */
    forService?: string;
}

// --- Marketing Audits (Old & New) ---
export type AuditEntity = 'Lead' | 'Client';
export type AuditStatusType = 'Draft' | 'In Progress' | 'Completed' | 'Sent';
export type MarketingAuditStatus = 'Requested' | 'InProgress' | 'AIGenerating' | 'ReviewPending' | 'Completed' | 'Error';
export type MarketingAuditFocusArea = 'SEO' | 'PPC' | 'Social Media' | 'Content' | 'UX/UI' | 'Email Marketing' | 'CRO';
export const marketingAuditFocusAreas: MarketingAuditFocusArea[] = ['SEO', 'PPC', 'Social Media', 'Content', 'UX/UI', 'Email Marketing', 'CRO'];

// Old structure for AuditRecord/MarketingAuditRequest (Legacy support)
export interface AuditConcernItem {
    concernName: string;
    status: AuditFindingStatus;
    notes?: string;
    key: string;
    label: string;
}

export interface AuditChecklistHeading {
    headingName: string;
    concerns: AuditConcernItem[];
}

export interface AuditParameterDetail {
    currentSituation: string;
    status: AuditFindingStatus;
    idealBenchmark?: string;
    suggestion?: string;
    estimatedLossPercent?: number;
}

export type AuditFindingStatus = 'Good' | 'Needs Improvement' | 'Critical' | 'Not Applicable' | 'Not Evaluated';
export const auditFindingStatuses: AuditFindingStatus[] = ['Good', 'Needs Improvement', 'Critical', 'Not Applicable', 'Not Evaluated'];

export interface MarketingAuditRequest {
    id: string;
    clientId: string;
    clientName?: string;
    websiteUrl: string;
    focusAreas: MarketingAuditFocusArea[];
    primaryGoals: string;
    competitors?: string[];
    additionalNotes?: string;
    status: MarketingAuditStatus;
    dateRequested: string; // ISO
    reportContent?: string; // Markdown
    lastGeneratedDate?: string; // ISO
    errorMessage?: string;
    aiExecutiveSummary?: string;
    aiOverallAuditScore?: number;
    aiTotalEstimatedConversionLoss?: string;
    aiChartsData?: any;
    detailedChecklist?: AuditChecklistHeading[];
    clientInfoForReport?: { name: string; companyName?: string; website?: string };
}

// --- D2C Audit Specific Structures (New) ---
export interface D2CAuditSection {
    scores: Record<string, number>; // e.g., { "pageSpeed": 8, "firstFold": 5 }
    issues: string; // Textarea content
    recommendations: string; // Textarea content
    checklist: string[]; // Array of selected checkbox labels
}

export interface D2CAuditData {
    website: D2CAuditSection;
    funnel: D2CAuditSection;
    ads: D2CAuditSection;
    brand: D2CAuditSection;
    retention: D2CAuditSection;
    tech: D2CAuditSection;
    summary: D2CAuditSection; // Reuses structure, uses scores.overall for score
}

// --- B2B / General Audit Specific Structures (New) ---
export interface B2BAuditSection {
    scores: Record<string, number>; // e.g., { "seoRank": 6, "ctaClarity": 7 }
    issues: string;
    recommendations: string;
    checklist: string[];
}

export interface B2BAuditData {
    leadGen: B2BAuditSection; // Lead Generation & Website SEO
    salesFunnel: B2BAuditSection; // Sales Funnel & Nurture
    adsOutbound: B2BAuditSection; // Ads & Outbound Channels
    offerPositioning: B2BAuditSection; // Offer & Consultative Fit
    crmFollowUp: B2BAuditSection; // CRM & Follow-up Speed
    techStack: B2BAuditSection; // B2B Tech & Tracking
    summary: B2BAuditSection;
}

export interface AuditRecord {
    id: string;
    leadId: string;
    leadName: string;
    auditTypeSubmitted: 'Manual' | 'AI-Assisted';
    dateConducted: string; // ISO
    conductedByUserId: string;
    conductedByUserName: string;
    overallSummary?: string;
    eCommerceAuditFindings?: { [key: string]: AuditParameterDetail }; // Legacy
    aiOverallScore?: number;
    aiTotalEstimatedConversionLoss?: number;
    
    // New Structured Data
    d2cData?: D2CAuditData; 
    b2bData?: B2BAuditData;
}


// New General Audit Interface (Unified)
export interface AuditData {
    executiveSummary: string;
    funnelAnalysis: string;
    creativeAnalysis: string;
    websiteAnalysis: string;
    actionPlan: string;
}

export interface Audit {
    id: string;
    title: string;
    entityType: AuditEntity;
    entityId: string;
    entityName: string;
    status: AuditStatusType;
    score?: number;
    dateCreated: string; // ISO
    tags?: string[];
    pdfUrl?: string;
    loomUrl?: string;
    notes?: string;
    auditData?: AuditData; // Simple Text based
    d2cAuditData?: D2CAuditData; // Complex Structured D2C data
    b2bAuditData?: B2BAuditData; // Complex Structured General/Other (B2B/SaaS/Service) data
    brandAuditType?: 'D2C' | 'B2B_Other'; // Differentiates the layout used
}


// --- Proposals & Onboarding ---
export type ProposalStatus = 'Draft' | 'SentToClient' | 'Signed' | 'Declined' | 'Archived';
export const proposalStatuses: ProposalStatus[] = ['Draft', 'SentToClient', 'Signed', 'Declined', 'Archived'];

export interface Proposal {
    id: string;
    clientId: string;
    clientName?: string; // Helper
    proposalNumber: string;
    version: number;
    status: ProposalStatus;
    generatedDate: string; // ISO
    lastUpdatedDate: string; // ISO
    subject?: string;
    message?: string; // Body content
    title?: string;
    content?: string; // For CreateProposalPanel
    estimatedBudget?: string;
    timeline?: string;
    validUntilDate?: string;
    /** Fixed-design proposal (builder). Old proposals only have `content`/`message`. */
    design?: import('./services/proposalDesign').ProposalDesign;
    /** Client link www.techinfigo.com/p/<publicId> once saved online. */
    publicId?: string;
    publicUrl?: string;
}

export interface PlatformCredential {
    id: string;
    platformName: string;
    loginUrl?: string;
    username?: string;
    email?: string;
    password?: string; // Ideally encrypted or not stored
    notes?: string;
}

export interface OnboardingKickoffData {
    id: string;
    clientId: string;
    submissionDate?: string;
    isSubmitted: boolean;
    businessName: string;
    industry?: string;
    targetAudience?: string;
    keyProductsServices?: string;
    uniqueSellingPoints?: string;
    currentMarketingChannels: string[];
    accessCredentials: PlatformCredential[];
    projectGoals?: string;
    preferredCommunication?: string;
    brandGuidelinesUrl?: string;
    existingAssetsUrl?: string;
}

export interface OnboardingChecklist {
    documentsCollected: boolean;
    orientationScheduled: boolean;
    systemAccessProvided: boolean;
    hrPoliciesShared: boolean;
}

export interface ExitChecklist {
    clearanceFormSubmitted: boolean;
    assetHandoverComplete: boolean;
    exitInterviewConducted: boolean;
    systemAccessRevoked: boolean;
}

// --- Campaigns ---
export type CampaignPlatform = 'GoogleAds' | 'MetaAds' | 'LinkedInAds' | 'TwitterAds' | 'EmailMarketing' | 'Other';
export const campaignPlatforms: CampaignPlatform[] = ['GoogleAds', 'MetaAds', 'LinkedInAds', 'TwitterAds', 'EmailMarketing', 'Other'];
export type CampaignStatus = 'Planning' | 'Active' | 'Paused' | 'Completed' | 'Archived';
export const campaignStatuses: CampaignStatus[] = ['Planning', 'Active', 'Paused', 'Completed', 'Archived'];
export type CampaignInsightsStatus = 'Generating' | 'Completed' | 'Error';

export interface CampaignAnomaly {
    id: string;
    campaignId: string;
    campaignName: string;
    metric: string;
    date: string;
    observedValue: number;
    expectedValue: number;
    deviationDescription: string;
    severity: 'Low' | 'Medium' | 'High' | 'Critical';
    potentialExplanation?: string;
}

export interface Campaign {
    id: string;
    clientId: string;
    clientNameDisplay?: string; // Helper for UI
    name: string;
    platform: CampaignPlatform;
    status: CampaignStatus;
    startDate?: string; // ISO
    endDate?: string; // ISO
    totalBudget?: number;
    allocatedSpend?: number;
    actualSpend?: number;
    campaignGoals?: string;
    targetROAS?: number;
    notes?: string;
    
    // Performance Data
    kpis?: {
        roas?: number;
        conversions?: number;
        cpa?: number;
        ctr?: number;
        cpm?: number;
        revenueGenerated?: number;
    };
    dailyPerformance?: { date: string; spend: number; revenue: number; conversions: number }[];
    chartData?: {
        spendVsBudget: { budget: number; spent: number };
        performanceTrend: { metricName: string; data: { date: string; revenue: number }[] };
    };
    
    // AI Analysis
    aiPerformanceInsights?: string;
    insightsStatus?: CampaignInsightsStatus;
    insightsErrorMessage?: string;
    anomalies?: CampaignAnomaly[];
}

// --- Communication ---
export interface EmailMessage {
    id: string;
    senderName?: string;
    senderEmail: string;
    recipientName?: string;
    recipientEmail: string;
    cc?: string[];
    bcc?: string[];
    subject: string;
    body: string;
    timestamp: string; // ISO
    folder: EmailFolder;
    isRead?: boolean;
    isStarred?: boolean;
    /** Folder the email came from, so restoring from Trash returns it home. */
    previousFolder?: EmailFolder;
    attachments?: EmailAttachment[]; // from file system
    attachmentsFromFiles?: File[]; // transient
}
export type EmailFolder = 'inbox' | 'sent' | 'drafts' | 'trash' | 'archive' | 'important';

export interface EmailAttachment {
    id: string;
    fileName: string;
    fileType: string;
    fileSize: number;
    dataUrl?: string;
}

export interface EmailTemplate {
    id: string;
    name: string;
    subject: string;
    body: string;
}

export interface ChatContact {
    id: string;
    name: string;
    profilePictureUrl?: string;
    lastMessage?: string;
    lastMessageTimestamp: string; // ISO
    isOnline: boolean;
    unreadCount?: number;
    email?: string;
    phone?: string;
    socialHandle?: string;
    tags?: string[];
    lastSeenTime?: string; // ISO
}

export interface ChatMessage {
    id: string;
    contactId: string;
    senderId: string; // 'me' or contactId
    text?: string;
    timestamp: string; // ISO
    status: 'sent' | 'delivered' | 'read';
    attachments?: { name: string; url: string; type: string }[];
}

// --- HR & Admin ---
export interface ActivityLogItem {
    id: string;
    userId: string;
    userName: string;
    actionType: string; // e.g., 'CREATE_CLIENT'
    entityType: string; // e.g., 'Client'
    entityId?: string;
    entityName?: string;
    timestamp: string; // ISO
    details: string;
}

export interface LeaveRequest {
    id: string;
    memberId: string;
    memberName: string;
    leaveType: LeaveType;
    startDate: string; // ISO
    endDate: string; // ISO
    reason: string;
    status: LeaveRequestStatus;
    requestedDate: string; // ISO
    adminNotes?: string;
    reviewedByUserId?: string;
    reviewedDate?: string;
}
export type LeaveType = 'Annual' | 'Sick' | 'Casual' | 'Unpaid' | 'Maternity' | 'Paternity';
export const leaveTypes: LeaveType[] = ['Annual', 'Sick', 'Casual', 'Unpaid', 'Maternity', 'Paternity'];
export type LeaveRequestStatus = 'Pending' | 'Approved' | 'Rejected' | 'CancelledByEmployee' | 'CancelledByAdmin';
export const leaveRequestStatuses: LeaveRequestStatus[] = ['Pending', 'Approved', 'Rejected', 'CancelledByEmployee', 'CancelledByAdmin'];

export interface AttendanceEntry {
    memberId: string;
    status: AttendanceStatus;
    checkInTime?: string; // HH:MM
    checkOutTime?: string; // HH:MM
}
export interface DailyAttendanceRecord {
    id: string;
    date: string; // YYYY-MM-DD
    entries: AttendanceEntry[];
}
export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Half-Day' | 'Leave' | 'N/A';
export const attendanceStatuses: AttendanceStatus[] = ['Present', 'Absent', 'Late', 'Half-Day', 'Leave'];

export interface PerformanceReview {
    id: string;
    employeeId: string;
    employeeName: string;
    reviewDate: string; // ISO
    reviewerId: string;
    reviewerName: string;
    performanceRatings: PerformanceRating;
    goalsAchieved: PerformanceGoalStatus;
    managerFeedback: string;
    growthDevelopmentPlan: string;
    nextReviewDate?: string; // ISO
    attachments?: EmailAttachment[];
}
export interface PerformanceRating {
    communication: number; // 1-5
    taskCompletion: number;
    innovation: number;
    punctuality: number;
}
export type PerformanceGoalStatus = 'Exceeded' | 'Achieved' | 'Partially Achieved' | 'Missed';
export const performanceGoalStatuses: PerformanceGoalStatus[] = ['Exceeded', 'Achieved', 'Partially Achieved', 'Missed'];

export interface HRDocument {
    id: string;
    name: string;
    category: HRDocumentCategory;
    employeeId?: string;
    uploadDate: string; // ISO
    uploadedByUserId: string;
    uploadedByUserName: string;
    file?: File; // Transient
    size?: number;
    type?: string;
    expiryDate?: string;
    notes?: string;
    status: HRDocumentStatus;
    displayType?: string; // Helper
}
export type HRDocumentCategory = 'Contract' | 'ID Proof' | 'Resume' | 'Offer Letter' | 'Appraisal' | 'Other';
export const hrDocumentCategories: HRDocumentCategory[] = ['Contract', 'ID Proof', 'Resume', 'Offer Letter', 'Appraisal', 'Other'];
export type HRDocumentStatus = 'Pending Approval' | 'Approved' | 'Rejected' | 'Expired';
export const hrDocumentStatuses: HRDocumentStatus[] = ['Pending Approval', 'Approved', 'Rejected', 'Expired'];

export interface PayrollRecord {
    id: string;
    employeeId: string;
    monthYear: string; // YYYY-MM
    baseSalary: number;
    bonuses: number;
    deductions: number;
    netSalary: number;
    status: PayrollStatus;
    paymentDate?: string; // ISO
    attendanceDays?: number;
}
export type PayrollStatus = 'Pending' | 'Processed' | 'Approved' | 'Paid' | 'Hold';

// --- Settings & Utils ---
export interface AppSettings {
    agencyName: string;
    agencyLogoUrl?: string;
    agencyGstin?: string;
    /** One term per line. When empty the invoice falls back to built-in defaults. */
    invoiceTerms?: string;
    /** Logo height on the invoice PDF, in px. Defaults to 100. */
    invoiceLogoHeight?: number;
    defaultCurrency: 'USD' | 'INR' | 'EUR' | 'GBP';
    defaultPaymentTerms?: number;
    leadsModule: {
        isEnabled: boolean;
        enableAutoReminders: boolean;
        enableNewItemNotifications: boolean;
        dataRetentionDays: number;
    };
    security: {
        twoFactorEnabled: boolean;
        sessionTimeoutMinutes: number;
    };
    /** H-b2: billing automation flags. Optional so older saved settings still load. */
    billing?: {
        /** When on, monthly agreed services auto-create a "bill to make" reminder each month. Default on. */
        autoMonthlyReminders?: boolean;
    };
    /** Self check-in: a member can mark their own attendance only from the office network (public IP). */
    attendance?: {
        /** Allowed office public IP(s). Empty = self check-in locked until an admin sets the office network. */
        officeIps?: string[];
    };
    /** Part K — Package Builder rates + templates (My Agency only). Optional for back-compatibility. */
    packaging?: {
        rates?: PackageRates;
        rateHistory?: PackageRateChange[];
        templates?: ServicePackageTemplate[];
        savedPackages?: SavedPackage[];
    };
}

/** Part K (K4): one chosen service line inside a built package. */
export interface PackageLine {
    templateId: string;
    name: string;                 // service name (+ tier)
    billing: PackageBilling;
    price: number;                // selling price (before any bundle discount)
}

/** Part K (K4): a package built for a client/enquiry and saved to reuse. */
export interface SavedPackage {
    id: string;
    name: string;
    clientId?: string;
    lines: PackageLine[];
    bundleDiscount?: { amount: number; on: PackageBilling };
    createdAt: string;
    createdBy?: string;
}

/** Part K: the agency's own rates used to price a package (never shown to clients). */
export interface PackageRates {
    salaryPerMonth: number;     // one team member's salary / month (default 20000)
    hoursPerMonth: number;      // working hours / month (default 160)
    sachinHourValue: number;    // Sachin's own hour value (default 500)
    targetMargin: number;       // 0..1, default 0.60
    minMargin: number;          // 0..1, default 0.40
    roundTo: number;            // round price up to nearest (default 1000 → ends in 999)
    overheadPerClient: number;  // fixed monthly overhead share per client (default 0)
}

/** Part K: one change to the rates, kept as an append-only history. */
export interface PackageRateChange {
    at: string;
    by?: string;
    text: string;   // e.g. "Target margin 60% → 55%"
}

export type PackageBilling = 'Monthly' | 'One-Time';

/** Part K: one task row inside a service template (quantities per tier, per-unit effort). */
export interface PackageTaskRow {
    id: string;
    task: string;
    qtyStarter: number;
    qtyBusiness: number;
    qtyGrowth: number;
    teamHours: number;   // team hours per unit
    sachinHours: number; // Sachin's hours per unit
    toolsCost: number;   // tools ₹ per unit
}

/** Part K: a service template (Social Media, Website, …). Rows are editable. */
export interface ServicePackageTemplate {
    id: string;
    name: string;
    billing: PackageBilling;
    notes?: string;
    rows: PackageTaskRow[];
}

export interface ApiKey {
    id: string;
    label: string;
    keyPrefix: string;
    createdAt: string;
    lastUsedAt?: string;
}

export type WebhookEvent = 'lead.created' | 'client.created' | 'invoice.paid' | 'task.completed';
export const availableWebhookEvents: WebhookEvent[] = ['lead.created', 'client.created', 'invoice.paid', 'task.completed'];

export interface Webhook {
    id: string;
    url: string;
    events: WebhookEvent[];
    isActive: boolean;
}

export type CustomFieldModule = 'Leads' | 'Clients' | 'Projects' | 'HR' | 'Finance';
export const customFieldModules: CustomFieldModule[] = ['Leads', 'Clients', 'Projects', 'HR', 'Finance'];
export type CustomFieldType = 'Text' | 'Number' | 'Date' | 'Dropdown' | 'Checkbox' | 'URL' | 'Email' | 'Multi-select';

export interface CustomField {
    id: string;
    label: string;
    type: CustomFieldType;
    modules: CustomFieldModule[];
    isRequired: boolean;
    status: 'Active' | 'Inactive';
    options?: string[]; // For Dropdown
    defaultValue?: any;
    validation?: {
        min?: number;
        max?: number;
        regex?: string;
    };
}

export interface SavedTaskView {
    id: string;
    name: string;
    params: {
        searchTerm: string;
        filters: {
            status: string[];
            priority: string[];
            projectId: string[];
            assigneeId: string[];
            due: string;
        };
        sort: { key: string; direction: string };
        viewMode: string;
    }
}

export interface AppNotification {
    id: string;
    type: 'info' | 'success' | 'warning' | 'error';
    title: string;
    message: string;
    timestamp: string; // ISO
    isRead: boolean;
    severity: 'Low' | 'Medium' | 'High';
    icon: any; // ReactNode
    taskId?: string; // Link to entity
    snoozedUntil?: string; // ISO — hidden from the list until this time
}

export type SOPCategory = 'Audit' | 'Ads' | 'Creative' | 'Retention' | 'Reporting' | 'Communication' | 'CRO' | 'Onboarding' | 'Pricing' | 'Other';

export interface SOP {
    id: string;
    title: string;
    category: SOPCategory;
    description: string;
    steps: string[];
    checklists?: string[];
    additionalNotes?: string;
    updatedAt: string; // ISO
}

export type SettingsSection = 'general' | 'userManagement' | 'rolesAndPermissions' | 'leadsSettings' | 'clientsSettings' | 'projectsSettings' | 'hrModuleSettings' | 'financeSettings' | 'calendarSettings' | 'notifications' | 'automation' | 'systemLogs' | 'apiAndWebhooks' | 'dataExportAndBackup' | 'security' | 'billingAndSubscription' | 'emailSettings' | 'customFields' | 'integrations' | 'formResponses' | 'clientCrm' | 'packageRates' | 'packageBuilder' | 'errorLog' | 'consentRecords';

export type PanelType = 'INVOICE_DETAIL_PANEL' | 'PROPOSAL_DETAIL_PANEL' | 'CREATE_PROPOSAL';

export interface ProjectsDrawerConfig {
    clientId?: string;
    projectId?: string;
    mode?: 'view' | 'create';
}
export type ProjectsDrawerMode = 'view' | 'create';

export interface CalendarEvent {
    id: string;
    date: Date;
    title: string;
    type: 'project' | 'task' | 'invoice' | 'lead' | 'audit' | 'anomaly' | 'leave' | 'custom' | 'client';
    originalItem?: any;
    colorClass?: string;
}

/** A manually-added calendar event (persisted, unlike the aggregated ones). */
export interface CustomCalendarEvent {
    id: string;
    date: string; // ISO
    title: string;
    notes?: string;
}

export interface ToastData {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  actions?: { label: string; onClick: () => void; variant?: 'primary' | 'secondary' }[];
  duration?: number;
  autoFocus?: boolean;
}

export interface Toast extends ToastData {
  id: number;
}

export interface BackupData {
    version: number;
    appSettings: AppSettings;
    clients: Client[];
    invoices: Invoice[];
    leads: Lead[];
    projects: Project[];
    tasks: Task[];
    teamMembers: TeamMember[];
    expenses: Expense[];
    payments: Payment[];
    activityHistory: ActivityLogItem[];
    auditRecords: AuditRecord[];
    marketingAudits: MarketingAuditRequest[];
    proposals: Proposal[];
    clientDocuments: ClientDocument[];
    onboardingKickoffData: OnboardingKickoffData[];
    campaigns: Campaign[];
    integrationPlatforms: IntegrationPlatform[];
    emails: EmailMessage[];
    chatContacts: ChatContact[];
    chatMessages: ChatMessage[];
    leaveRequests: LeaveRequest[];
    dailyAttendanceRecords: DailyAttendanceRecord[];
    performanceReviews: PerformanceReview[];
    hrDocuments: HRDocument[];
    payrollRecords: PayrollRecord[];
    roleDefinitions: RoleDefinition[];
    apiKeys: ApiKey[];
    webhooks: Webhook[];
    emailTemplates: EmailTemplate[];
    customFields: CustomField[];
    timeLogs: TimeLog[];
    savedViews: SavedTaskView[];
    notifications: AppNotification[];
    sops: SOP[];
    audits: Audit[];
}

export interface ImportSummary {
    counts: Record<string, number>;
    data: BackupData;
}

export interface DashboardSuggestion {
    id: string;
    title: string;
    description: string;
    icon?: React.ReactNode;
    actionLabel?: string;
    actionPath?: () => void;
    severity?: 'Low' | 'Medium' | 'High';
}

export interface IntegrationPlatform {
    id: string;
    name: string;
    description: string;
    category: string;
    status: 'Connected' | 'Not Connected' | 'Coming Soon' | 'Error' | 'Disabled';
    logoUrl?: string;
    docsUrl?: string;
    manageUrl?: string;
}

export interface DiagnosticLog {
    timestamp: string;
    type: 'info' | 'warning' | 'error';
    message: string;
}

export type ModalType = 
  | 'LEAD_FORM' | 'CLIENT_FORM' | 'PROJECT_FORM' | 'TASK_FORM' 
  | 'INVOICE_FORM' | 'EXPENSE_FORM' | 'PAYMENT_FORM' | 'TIME_LOG_FORM'
  | 'EMAIL_COMPOSE' | 'VIEW_EMAIL' | 'FOLLOW_UP' | 'AUDIT_FORM'
  | 'AUDIT_REPORT' | 'TEAM_MEMBER_FORM' | 'LEAVE_REQUEST_FORM'
  | 'TEAM_ACTION' | 'CONFIRMATION' | 'CAMPAIGN_FORM' | 'CAMPAIGN_REPORT'
  | 'SEND_INVOICE' | 'INVOICE_BILL_VIEW' | 'TEAM_MEMBER_HR_FORM'
  | 'MARK_ATTENDANCE' | 'APPROVE_LEAVES' | 'UPLOAD_HR_DOC'
  | 'SCHEDULE_EXIT_INTERVIEW' | 'ONBOARDING_CHECKLIST' | 'EXIT_CHECKLIST'
  | 'PAYSLIP' | 'PROCESS_SALARY' | 'PROPOSAL_FORM' | 'KICKOFF_FORM'
  | 'SEND_PROPOSAL' | 'PERFORMANCE_REVIEW' | 'CUSTOM_FIELD_FORM'
  | 'CALENDAR_EVENT_DETAIL' | 'TEAM_MEMBER_HR_DETAIL' | 'SETTINGS'
  | 'SEND_AUDIT_REPORT' | 'IMPORT_CONFIRMATION' | 'SOP_FORM'
  | 'CLIENT_REPORT_GENERATOR'; // Added CLIENT_REPORT_GENERATOR