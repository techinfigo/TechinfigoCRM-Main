
import React, { useState } from 'react';
import { SettingsSectionCard } from '../SettingsSectionCard';
import { SettingsSection, FeatureKey, PermissionAction } from '../../types';
import { 
    Cog8ToothIcon, UsersIcon, ShieldCheckIcon, KeyIcon, CreditCardIcon, 
    Squares2x2Icon, BellIcon, EnvelopeIcon, PlusCircleIcon, LinkIcon, 
    DocumentMagnifyingGlassIcon, ArrowDownTrayIcon 
} from '@heroicons/react/24/outline';
import {
    Settings, Users, Shield, Lock, CreditCard, LayoutGrid, Bell, Mail, PlusCircle, Link, FileSearch, Download, Store, Wallet, HeartPulse, Calculator
} from 'lucide-react';
import { packageBuilderEnabled, settingsSplitEnabled, errorLogEnabled, consentRecordEnabled } from '../../phase2Flags';

// settingsSplitV1: which side each settings section belongs to. Client Portal =
// the client-CRM / client-facing settings; everything else is Agency. Hidden
// sections stay hidden regardless. (Only the menu placement changes — not where
// a setting saves or what it does.)
type SettingsScope = 'agency' | 'clientPortal';
const CLIENT_PORTAL_SECTIONS: string[] = ['clientCrm'];
const scopeOf = (id: string): SettingsScope => (CLIENT_PORTAL_SECTIONS.includes(id) ? 'clientPortal' : 'agency');


interface SettingsSidebarProps {
  activeSection: SettingsSection;
  setActiveSection: (section: SettingsSection) => void;
  hasPermission: (featureKey: FeatureKey, action: PermissionAction) => boolean;
}

export const SettingsSidebar: React.FC<SettingsSidebarProps> = ({ activeSection, setActiveSection, hasPermission }) => {
  
  const navItems = [
    // Client CRM is the heart of the agency — keep it right at the top.
    { id: 'clientCrm', label: 'Client CRM', icon: <Store className="w-4 h-4" />, group: 'Client CRM' },

    { id: 'general', label: 'General', icon: <Settings className="w-4 h-4" />, group: 'General' },
    { id: 'userManagement', label: 'User Management', icon: <Users className="w-4 h-4" />, group: 'General' },
    { id: 'rolesAndPermissions', label: 'Roles & Permissions', icon: <Shield className="w-4 h-4" />, group: 'General' },
    { id: 'security', label: 'Security', icon: <Lock className="w-4 h-4" />, group: 'General' },
    { id: 'billingAndSubscription', label: 'Billing & Subscription', icon: <CreditCard className="w-4 h-4" />, group: 'General' },

    { id: 'leadsSettings', label: 'Leads', icon: <LayoutGrid className="w-4 h-4" />, group: 'Modules' },
    { id: 'clientsSettings', label: 'Clients', icon: <Users className="w-4 h-4" />, group: 'Modules' },
    { id: 'projectsSettings', label: 'Projects', icon: <LayoutGrid className="w-4 h-4" />, group: 'Modules' },
    { id: 'hrModuleSettings', label: 'HR Module', icon: <Users className="w-4 h-4" />, group: 'Modules' },
    { id: 'financeSettings', label: 'Finance', icon: <Wallet className="w-4 h-4" />, group: 'Modules' },
    { id: 'packageRates', label: 'Package Rates', icon: <Calculator className="w-4 h-4" />, group: 'Modules' },
    { id: 'packageBuilder', label: 'Package Builder', icon: <Calculator className="w-4 h-4" />, group: 'Modules' },
    { id: 'calendarSettings', label: 'Calendar', icon: <LayoutGrid className="w-4 h-4" />, group: 'Modules' },

    { id: 'notifications', label: 'Notifications', icon: <Bell className="w-4 h-4" />, group: 'Advanced' },
    { id: 'emailSettings', label: 'Email', icon: <Mail className="w-4 h-4" />, group: 'Advanced' },
    { id: 'customFields', label: 'Custom Fields', icon: <PlusCircle className="w-4 h-4" />, group: 'Advanced' },
    { id: 'automation', label: 'Automation', icon: <Settings className="w-4 h-4" />, group: 'Advanced' },

    { id: 'integrations', label: 'Integrations', icon: <Link className="w-4 h-4" />, group: 'System' },
    { id: 'apiAndWebhooks', label: 'API & Webhooks', icon: <Link className="w-4 h-4" />, group: 'System' },
    { id: 'formResponses', label: 'Form Responses', icon: <FileSearch className="w-4 h-4" />, group: 'System' },
    { id: 'systemLogs', label: 'System Logs', icon: <FileSearch className="w-4 h-4" />, group: 'System' },
    { id: 'dataExportAndBackup', label: 'Data, Backup & Health', icon: <HeartPulse className="w-4 h-4" />, group: 'System' },
    { id: 'errorLog', label: 'Error Log', icon: <FileSearch className="w-4 h-4" />, group: 'System' },
    { id: 'consentRecords', label: 'Consent Records', icon: <Shield className="w-4 h-4" />, group: 'System' },
  ];
  
  // Hidden: these need a backend or are unimplemented stubs (developer features
  // and placeholders). Removing them keeps Settings to what actually works.
  // Hidden: developer/backend features + module-settings pages whose toggles
  // don't persist or control real behaviour yet. Finance settings stays (it's real).
  const HIDDEN_SECTIONS = ['integrations', 'apiAndWebhooks', 'automation', 'formResponses', 'systemLogs', 'billingAndSubscription', 'leadsSettings', 'clientsSettings', 'projectsSettings', 'hrModuleSettings', 'calendarSettings', 'notifications'];
  const visibleItems = navItems.filter(item =>
    !HIDDEN_SECTIONS.includes(item.id) &&
    // Part K: Package Rates & Builder only show when the package_builder flag is on.
    ((item.id !== 'packageRates' && item.id !== 'packageBuilder') || packageBuilderEnabled()) &&
    // errorLogV1: Error Log only shows when the flag is on.
    (item.id !== 'errorLog' || errorLogEnabled()) &&
    // consentRecordV1: Consent Records only shows when the flag is on.
    (item.id !== 'consentRecords' || consentRecordEnabled())
  );

  // settingsSplitV1: when ON, show a top switch and only one side's sections.
  const split = settingsSplitEnabled();
  const [scope, setScope] = useState<SettingsScope>(scopeOf(activeSection));
  const scopedItems = split ? visibleItems.filter((item) => scopeOf(item.id) === scope) : visibleItems;

  const switchTo = (next: SettingsScope) => {
    setScope(next);
    const first = visibleItems.find((item) => scopeOf(item.id) === next);
    if (first && scopeOf(activeSection) !== next) setActiveSection(first.id as SettingsSection);
  };

  const groupedItems = scopedItems.reduce((acc, item) => {
    (acc[item.group] = acc[item.group] || []).push(item);
    return acc;
  }, {} as Record<string, typeof navItems>);

  return (
    <nav className="space-y-6">
      {split && (
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          {([['agency', 'Agency Settings'], ['clientPortal', 'Client Portal Settings']] as [SettingsScope, string][]).map(([s, label]) => (
            <button
              key={s}
              onClick={() => switchTo(s)}
              className={`px-2 py-2 rounded-lg text-xs font-bold transition-colors ${scope === s ? 'bg-white dark:bg-slate-700 text-secondary-accent shadow-sm' : 'text-text-muted dark:text-slate-400 hover:text-text-base'}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {Object.entries(groupedItems).map(([groupName, items]) => (
        <div key={groupName}>
          <h3 className="px-3 py-2 text-xs font-semibold text-text-muted dark:text-slate-500 uppercase tracking-wider">{groupName}</h3>
          <ul className="space-y-0.5 mt-1">
            {items.map(item => (
              <li key={item.id}>
                <button
                  onClick={() => setActiveSection(item.id as SettingsSection)}
                  className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-colors duration-150 group
                    ${activeSection === item.id
                      ? 'bg-secondary-accent/10 text-secondary-accent'
                      : 'text-text-base dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/50'
                    }`}
                >
                  <span className={`mr-3 ${activeSection === item.id ? 'text-secondary-accent' : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-600 dark:group-hover:text-slate-300'}`}>
                    {item.icon}
                  </span>
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
};
