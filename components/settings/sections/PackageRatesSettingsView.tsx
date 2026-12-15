import React, { useState, useEffect } from 'react';
import { AppSettings, FeatureKey, PermissionAction, PackageRates, PackageRateChange } from '../../../types';
import { SettingsSectionCard } from '../SettingsSectionCard';
import { Input } from '../../common/Input';
import { Button } from '../../common/Button';
import { FormField } from '../../common/FormField';
import { DEFAULT_RATES, teamCostPerHour } from '../../../selectors/packagePricing';

/**
 * Part K (K1) — "My Rates": the agency's own costs and margins used to price a
 * package. My Agency / Super Admin only, behind the package_builder flag. These
 * numbers are NEVER shown to clients. Changes are kept as a short history.
 */

interface Props {
  appSettings: AppSettings;
  onSaveSettings: (settings: AppSettings) => void;
  hasPermission: (featureKey: FeatureKey, action: PermissionAction) => boolean;
  currentUserName?: string;
}

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

export const PackageRatesSettingsView: React.FC<Props> = ({ appSettings, onSaveSettings, hasPermission, currentUserName }) => {
  const saved: PackageRates = appSettings.packaging?.rates ?? DEFAULT_RATES;
  const [rates, setRates] = useState<PackageRates>(saved);
  const [changed, setChanged] = useState(false);
  const canManage = hasPermission('adminSettings', 'canManage');

  useEffect(() => {
    setRates(appSettings.packaging?.rates ?? DEFAULT_RATES);
    setChanged(false);
  }, [appSettings]);

  const num = (v: string) => {
    const n = v === '' ? 0 : Number(v);
    return isNaN(n) || n < 0 ? 0 : n;
  };
  const set = (k: keyof PackageRates, v: number) => { setRates(prev => ({ ...prev, [k]: v })); setChanged(true); };

  // Build a short, readable summary of what changed, for the history.
  const diffText = (): string => {
    const parts: string[] = [];
    const pct = (x: number) => `${Math.round(x * 100)}%`;
    if (rates.salaryPerMonth !== saved.salaryPerMonth) parts.push(`Salary ${inr(saved.salaryPerMonth)} → ${inr(rates.salaryPerMonth)}`);
    if (rates.hoursPerMonth !== saved.hoursPerMonth) parts.push(`Hours/month ${saved.hoursPerMonth} → ${rates.hoursPerMonth}`);
    if (rates.sachinHourValue !== saved.sachinHourValue) parts.push(`Owner/hour ${inr(saved.sachinHourValue)} → ${inr(rates.sachinHourValue)}`);
    if (rates.targetMargin !== saved.targetMargin) parts.push(`Target margin ${pct(saved.targetMargin)} → ${pct(rates.targetMargin)}`);
    if (rates.minMargin !== saved.minMargin) parts.push(`Min margin ${pct(saved.minMargin)} → ${pct(rates.minMargin)}`);
    if (rates.roundTo !== saved.roundTo) parts.push(`Round to ${inr(saved.roundTo)} → ${inr(rates.roundTo)}`);
    if (rates.overheadPerClient !== saved.overheadPerClient) parts.push(`Overhead/client ${inr(saved.overheadPerClient)} → ${inr(rates.overheadPerClient)}`);
    return parts.join(' · ');
  };

  const handleSave = () => {
    const text = diffText();
    const history = appSettings.packaging?.rateHistory ?? [];
    const entry: PackageRateChange | null = text
      ? { at: new Date().toISOString(), by: currentUserName || 'System', text }
      : null;
    onSaveSettings({
      ...appSettings,
      packaging: {
        ...(appSettings.packaging || {}),
        rates,
        rateHistory: entry ? [entry, ...history].slice(0, 100) : history,
      },
    });
    setChanged(false);
  };

  const resetDefaults = () => { setRates(DEFAULT_RATES); setChanged(true); };

  const history = appSettings.packaging?.rateHistory ?? [];

  return (
    <div className="space-y-6">
      <SettingsSectionCard
        title="My Rates"
        description="Your own costs and margins used to price packages. These are never shown to clients."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Team member salary (per month)" htmlFor="salaryPerMonth">
            <Input id="salaryPerMonth" type="number" value={String(rates.salaryPerMonth)} onChange={(e) => set('salaryPerMonth', num(e.target.value))} disabled={!canManage} />
          </FormField>
          <FormField label="Working hours (per month)" htmlFor="hoursPerMonth">
            <Input id="hoursPerMonth" type="number" value={String(rates.hoursPerMonth)} onChange={(e) => set('hoursPerMonth', num(e.target.value))} disabled={!canManage} />
          </FormField>
          <FormField label="Your own value (per hour)" htmlFor="sachinHourValue">
            <Input id="sachinHourValue" type="number" value={String(rates.sachinHourValue)} onChange={(e) => set('sachinHourValue', num(e.target.value))} disabled={!canManage} />
          </FormField>
          <FormField label="Overhead share per client (per month)" htmlFor="overheadPerClient">
            <Input id="overheadPerClient" type="number" value={String(rates.overheadPerClient)} onChange={(e) => set('overheadPerClient', num(e.target.value))} disabled={!canManage} />
          </FormField>
          <FormField label="Target margin (%)" htmlFor="targetMargin">
            <Input id="targetMargin" type="number" value={String(Math.round(rates.targetMargin * 100))} onChange={(e) => set('targetMargin', Math.min(99, num(e.target.value)) / 100)} disabled={!canManage} />
          </FormField>
          <FormField label="Minimum margin (%)" htmlFor="minMargin">
            <Input id="minMargin" type="number" value={String(Math.round(rates.minMargin * 100))} onChange={(e) => set('minMargin', Math.min(99, num(e.target.value)) / 100)} disabled={!canManage} />
          </FormField>
          <FormField label="Round price up to nearest (₹)" htmlFor="roundTo">
            <Input id="roundTo" type="number" value={String(rates.roundTo)} onChange={(e) => set('roundTo', num(e.target.value) || 1)} disabled={!canManage} />
          </FormField>
        </div>

        <div className="mt-4 rounded-lg bg-bg-base dark:bg-bg-muted border border-border-base dark:border-border-muted p-3 text-sm">
          <span className="text-text-muted">Team cost per hour (salary ÷ hours): </span>
          <span className="font-bold text-text-heading dark:text-white">{inr(teamCostPerHour(rates))}/hour</span>
          <p className="text-xs text-text-muted mt-1">All prices are before GST. GST is added on the bill (Part H). Price ends in ₹…999 after rounding.</p>
        </div>

        <div className="mt-5 flex justify-between items-center gap-3 flex-wrap">
          <Button variant="secondary" size="sm" onClick={resetDefaults} disabled={!canManage}>Reset to defaults</Button>
          <Button onClick={handleSave} disabled={!changed || !canManage}>{changed ? 'Save rates' : 'Rates saved'}</Button>
        </div>
      </SettingsSectionCard>

      {history.length > 0 && (
        <SettingsSectionCard title="Change history" description="Every change to your rates (never edited).">
          <ol className="space-y-2">
            {history.slice(0, 15).map((h, i) => (
              <li key={i} className="text-sm border-b border-border-base dark:border-border-muted pb-2 last:border-0">
                <p className="text-text-heading dark:text-white">{h.text}</p>
                <p className="text-[11px] text-text-muted">{new Date(h.at).toLocaleString('en-IN')}{h.by ? ` · ${h.by}` : ''}</p>
              </li>
            ))}
          </ol>
        </SettingsSectionCard>
      )}
    </div>
  );
};
