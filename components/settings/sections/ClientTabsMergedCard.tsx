import React, { useState } from 'react';
import { SettingsSectionCard } from '../SettingsSectionCard';
import { clientTabsMergedEnabled, setClientTabsMerged } from '../../../phase2Flags';

/**
 * clientTabsMergedV1 control: group the client detail page's 12 top-level tabs
 * into ~6 (Overview, Work, Billing, Content, Marketing Audits, Files & Access).
 * Pure UI grouping — same components, same data, same calculations. Default OFF.
 * Flipping it only changes the layout; nothing is created or changed. Needs a
 * page refresh to take effect.
 */
interface Props {
  canManageData: boolean;
}

export const ClientTabsMergedCard: React.FC<Props> = ({ canManageData }) => {
  const [on, setOn] = useState<boolean>(clientTabsMergedEnabled());
  const [justChanged, setJustChanged] = useState(false);

  const toggle = (next: boolean) => {
    setClientTabsMerged(next);
    setOn(next);
    setJustChanged(true);
  };

  return (
    <SettingsSectionCard
      title="Grouped client tabs (new layout)"
      description="Group the client page's 12 tabs into 6 (Overview, Work, Billing, Content, Marketing Audits, Files & Access). Same features, just fewer tabs. My Agency only."
    >
      <div className="space-y-3">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={on}
            disabled={!canManageData}
            onChange={(e) => toggle(e.target.checked)}
            className="mt-1 h-4 w-4"
          />
          <span>
            <span className="font-semibold text-text-base">Use the new grouped tabs</span>
            <span className="block text-xs text-text-muted">
              When ON: the client page shows 6 grouped tabs with sub-tabs inside. When OFF: the old 12-tab layout, exactly as now.
            </span>
          </span>
        </label>

        {justChanged && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 text-sm p-3">
            🔄 Please <b>refresh the page</b> for this to take effect. Untick it any time — your data is never touched.
          </div>
        )}
      </div>
    </SettingsSectionCard>
  );
};
