import React, { useState } from 'react';
import { SettingsSectionCard } from '../SettingsSectionCard';
import { settingsSplitEnabled, setSettingsSplit } from '../../../phase2Flags';

/**
 * settingsSplitV1 control: split the single Settings list into two sides —
 * Agency Settings and Client Portal Settings — chosen by a switch at the top of
 * Settings. Pure re-organising of where sections appear; nothing a setting saves
 * or does changes. Default OFF. Needs a page refresh to take effect.
 */
interface Props {
  canManageData: boolean;
}

export const SettingsSplitCard: React.FC<Props> = ({ canManageData }) => {
  const [on, setOn] = useState<boolean>(settingsSplitEnabled());
  const [justChanged, setJustChanged] = useState(false);

  const toggle = (next: boolean) => {
    setSettingsSplit(next);
    setOn(next);
    setJustChanged(true);
  };

  return (
    <SettingsSectionCard
      title="Split Settings: Agency vs Client Portal"
      description="Show a switch at the top of Settings to pick one side — Agency Settings or Client Portal Settings — so the two are not mixed in one list. My Agency only."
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
            <span className="font-semibold text-text-base">Use the two-side Settings layout</span>
            <span className="block text-xs text-text-muted">
              When ON: Settings opens on Agency Settings, with a switch to Client Portal Settings. When OFF: the current single list, exactly as now.
            </span>
          </span>
        </label>

        {justChanged && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 text-sm p-3">
            🔄 Please <b>refresh the page</b> for this to take effect. Untick it any time — your settings are never touched.
          </div>
        )}
      </div>
    </SettingsSectionCard>
  );
};
