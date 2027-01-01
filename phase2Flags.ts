/**
 * PHASE 2 — feature flags for the move to per-record lead storage.
 *
 * Both default OFF. They live in localStorage so the owner can flip them from
 * the Settings screen WITHOUT a new deploy, and flip them back in one click if
 * anything looks wrong ("rollback in seconds"). Shipping the code changes
 * nothing until a flag is turned on.
 *
 *  - lead_mirror : ALSO save every lead as its own record (users/{uid}/leads/{id}),
 *                  in parallel with the existing blob. Nothing reads it yet, so
 *                  turning this on cannot change what the app shows. (Step 2A)
 *  - lead_read   : READ leads live from the per-record store instead of the blob,
 *                  so two devices / the portal can no longer overwrite each
 *                  other's whole list. The one real "switch". (Step 2C)
 */

const MIRROR_KEY = 'phase2_lead_mirror';
const READ_KEY = 'phase2_lead_read';
// Client-CRM upgrade — Step 1: split the CRM into "My Agency" and "Clients"
// workspaces. OFF by default, so shipping it changes nothing until flipped.
const WORKSPACES_KEY = 'crm_workspaces';

function flagOn(key: string): boolean {
  try {
    return localStorage.getItem(key) === 'on';
  } catch {
    return false;
  }
}

function setFlag(key: string, on: boolean): void {
  try {
    if (on) localStorage.setItem(key, 'on');
    else localStorage.removeItem(key);
  } catch {
    /* ignore storage errors */
  }
}

/** Step 2A — mirror new/changed leads into the per-record store (safe, additive). */
export const leadMirrorEnabled = (): boolean => flagOn(MIRROR_KEY);
export const setLeadMirror = (on: boolean): void => setFlag(MIRROR_KEY, on);

/** Step 2C — read leads live from the per-record store (the live switch). */
export const leadReadFromRecordsEnabled = (): boolean => flagOn(READ_KEY);
export const setLeadReadFromRecords = (on: boolean): void => setFlag(READ_KEY, on);

/** Client-CRM Step 1 — show the two-workspace split (My Agency / Clients). */
export const workspacesEnabled = (): boolean => flagOn(WORKSPACES_KEY);
export const setWorkspaces = (on: boolean): void => setFlag(WORKSPACES_KEY, on);

// Part K — Package Builder (My Agency, Super Admin only): price a package from
// hours + costs + margin. OFF by default, so shipping it changes nothing.
const PACKAGE_BUILDER_KEY = 'package_builder';
export const packageBuilderEnabled = (): boolean => flagOn(PACKAGE_BUILDER_KEY);
export const setPackageBuilder = (on: boolean): void => setFlag(PACKAGE_BUILDER_KEY, on);

// clientTabsMergedV1: group the client detail page's 12 top-level tabs into ~6
// (Overview, Work, Billing, Content, Marketing Audits, Files & Access). Pure UI
// grouping — same components, same data. Default ON (the grouped layout is the
// normal view); set explicitly to 'off' to fall back to the old 12-tab layout.
const CLIENT_TABS_MERGED_KEY = 'clientTabsMergedV1';
export const clientTabsMergedEnabled = (): boolean => {
  try { return localStorage.getItem(CLIENT_TABS_MERGED_KEY) !== 'off'; } catch { return true; }
};
export const setClientTabsMerged = (on: boolean): void => {
  try {
    if (on) localStorage.removeItem(CLIENT_TABS_MERGED_KEY);
    else localStorage.setItem(CLIENT_TABS_MERGED_KEY, 'off');
  } catch { /* ignore storage errors */ }
};

// settingsSplitV1: split the single Settings list into two sides — Agency
// Settings and Client Portal Settings — chosen by a switch at the top. Pure
// re-organising of where sections appear; no setting changes where it saves or
// what it does. OFF by default, so the current single list shows.
const SETTINGS_SPLIT_KEY = 'settingsSplitV1';
export const settingsSplitEnabled = (): boolean => flagOn(SETTINGS_SPLIT_KEY);
export const setSettingsSplit = (on: boolean): void => setFlag(SETTINGS_SPLIT_KEY, on);

// templateAwareFieldsV1: form example text (placeholders/suggestions) reads from
// the per-template content pack (templateContent.ts) instead of being hard-coded,
// so each client's form shows examples that match its business template. Only the
// example text changes — never what a field saves. OFF by default.
const TEMPLATE_AWARE_FIELDS_KEY = 'templateAwareFieldsV1';
// ON by default now (template-aware lead tag names: Property / Service / Course /
// Product etc.). Can still be turned off explicitly from Settings if needed.
export const templateAwareFieldsEnabled = (): boolean => {
  try { return localStorage.getItem(TEMPLATE_AWARE_FIELDS_KEY) !== 'off'; } catch { return true; }
};
export const setTemplateAwareFields = (on: boolean): void => {
  try { if (on) localStorage.removeItem(TEMPLATE_AWARE_FIELDS_KEY); else localStorage.setItem(TEMPLATE_AWARE_FIELDS_KEY, 'off'); } catch { /* ignore */ }
};

// leadPowersV1: per-role lead powers (A1–A7), stage-based access (a role sees
// only chosen stages), and undo/correct with a kept trail. One base feature for
// every template/client; data saves in one place. OFF by default.
const LEAD_POWERS_KEY = 'leadPowersV1';
export const leadPowersEnabled = (): boolean => flagOn(LEAD_POWERS_KEY);
export const setLeadPowers = (on: boolean): void => setFlag(LEAD_POWERS_KEY, on);

// clientLeadsOutV1: keep client leads (clientId set) OUT of the agency "My Leads"
// view at all times — they belong in the Clients workspace. One view-filter, no
// data moved. OFF by default = today's behaviour.
const CLIENT_LEADS_OUT_KEY = 'clientLeadsOutV1';
export const clientLeadsOutEnabled = (): boolean => flagOn(CLIENT_LEADS_OUT_KEY);
export const setClientLeadsOut = (on: boolean): void => setFlag(CLIENT_LEADS_OUT_KEY, on);

// contentCalendarV1: richer content calendar (bulk upload, script card, approve/change,
// client edits + diff/history, comments, suggest-a-post) shared by the agency CRM and
// the client portal. OFF (default) = today's content behaviour.
const CONTENT_CALENDAR_KEY = 'contentCalendarV1';
export const contentCalendarEnabled = (): boolean => flagOn(CONTENT_CALENDAR_KEY);
export const setContentCalendar = (on: boolean): void => setFlag(CONTENT_CALENDAR_KEY, on);

// errorLogV1: built-in error tracking + "Report a problem" (own DB, no third party).
// OFF (default) = no logging, no Error Log screen, no report button — exactly as today.
const ERROR_LOG_KEY = 'errorLogV1';
export const errorLogEnabled = (): boolean => flagOn(ERROR_LOG_KEY);
export const setErrorLog = (on: boolean): void => setFlag(ERROR_LOG_KEY, on);

// consentRecordV1: DPDP consent popup + tamper-proof consent records (app + CRM + portal).
// OFF (default) = no consent popup, no records, exactly as today.
const CONSENT_RECORD_KEY = 'consentRecordV1';
export const consentRecordEnabled = (): boolean => flagOn(CONSENT_RECORD_KEY);
export const setConsentRecord = (on: boolean): void => setFlag(CONSENT_RECORD_KEY, on);
