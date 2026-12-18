import React from 'react';
import { SettingsSectionCard } from '../SettingsSectionCard';
import { FeatureKey, PermissionAction, Client } from '../../../types';
import { ClientCrmStep1Card } from './ClientCrmStep1Card';
import { ClientStagesCard } from './ClientStagesCard';
import { Phase2LeadStorageCard } from './Phase2LeadStorageCard';
import { FeatureRolloutCard } from './FeatureRolloutCard';
import { PackageBuilderCard } from './PackageBuilderCard';
import { ClientTabsMergedCard } from './ClientTabsMergedCard';
import { SettingsSplitCard } from './SettingsSplitCard';

interface ClientCrmSettingsViewProps {
  hasPermission: (featureKey: FeatureKey, action: PermissionAction) => boolean;
  clients?: Client[];
  onUpdateClient?: (client: Client) => void;
  onLogActivity?: (entry: { actionType: string; entityType: string; entityName?: string; entityId?: string; details: string }) => void;
}

/**
 * Settings → Client CRM. One place for the controls that shape the client CRM,
 * moved here (with plain names) from "Data & Export" where they did not belong.
 * Per-client setup still lives on each client's "Client CRM" tab.
 */

// The canonical stage labels and customer-module name for each business type.
// (Read-only reference; editing templates comes later.)
const BUSINESS_TYPES: { type: string; category: string; stages: string[]; customers: string }[] = [
  { type: 'General (default)', category: 'Product', stages: ['New Lead', 'Contacted', 'Interested', 'Converted', 'Lost'], customers: 'Customers' },
  { type: 'Clinic / Healthcare', category: 'Medical', stages: ['New Enquiry', 'Contacted', 'Appointment Booked', 'Patient Visited', 'Lost'], customers: 'Patients' },
  { type: 'Real Estate', category: 'Service', stages: ['New Lead', 'Contacted', 'Site Visit Scheduled', 'Booking Done', 'Lost'], customers: 'Clients' },
  { type: 'Coaching / Education', category: 'Service', stages: ['New Enquiry', 'Contacted', 'Demo Scheduled', 'Admission Done', 'Lost'], customers: 'Clients' },
];

export const ClientCrmSettingsView: React.FC<ClientCrmSettingsViewProps> = ({ hasPermission, clients = [], onUpdateClient, onLogActivity }) => {
  const canManageData = hasPermission('adminData', 'canManage');

  return (
    <div className="space-y-6">
      {/* 1. Agency / Clients switch (was "Step 1") */}
      <ClientCrmStep1Card canManageData={canManageData} />

      {/* Feature rollout — turn features on/off across clients */}
      <FeatureRolloutCard clients={clients} onUpdateClient={onUpdateClient} onLogActivity={onLogActivity} />

      {/* 2. Business types and labels (read-only reference) */}
      <SettingsSectionCard
        title="Business types & labels"
        description="The stage names and customer name each business type uses. Set per client on their Client CRM tab. (Editing templates comes later.)"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="text-left text-text-muted border-b border-border-base dark:border-slate-700">
                <th className="py-2 pr-3 font-semibold">Business type</th>
                <th className="py-2 pr-3 font-semibold">Pipeline stages</th>
                <th className="py-2 pr-3 font-semibold">Customers called</th>
              </tr>
            </thead>
            <tbody>
              {BUSINESS_TYPES.map((b) => (
                <tr key={b.type} className="border-b border-border-base dark:border-slate-800 align-top">
                  <td className="py-2.5 pr-3 font-semibold text-text-heading dark:text-white whitespace-nowrap">{b.type}</td>
                  <td className="py-2.5 pr-3">
                    <div className="flex flex-wrap gap-1.5">
                      {b.stages.map((s, i) => (
                        <span key={s} className={`text-xs px-2 py-0.5 rounded-full border ${i === b.stages.length - 1 ? 'border-rose-300 text-rose-600' : 'border-border-base dark:border-slate-700 text-text-base dark:text-slate-200'}`}>{s}</span>
                      ))}
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 font-semibold text-text-base dark:text-slate-200 whitespace-nowrap">{b.customers}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-text-muted">Other business types (restaurant, retail, hotel, D2C) use the General labels until approved.</p>
      </SettingsSectionCard>

      {/* 3. Client CRM rollout (was "Step 2") */}
      <ClientStagesCard canManageData={canManageData} />

      {/* 4. Lead storage (cloud records) */}
      <Phase2LeadStorageCard canManageData={canManageData} />

      {/* 5. Part K — Package Builder (My Agency) */}
      <PackageBuilderCard canManageData={canManageData} />

      {/* 6. clientTabsMergedV1 — grouped client tabs (My Agency) */}
      <ClientTabsMergedCard canManageData={canManageData} />

      {/* 7. settingsSplitV1 — split Settings into Agency vs Client Portal */}
      <SettingsSplitCard canManageData={canManageData} />
    </div>
  );
};
