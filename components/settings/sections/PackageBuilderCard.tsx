import React, { useState } from 'react';
import { SettingsSectionCard } from '../SettingsSectionCard';
import { packageBuilderEnabled, setPackageBuilder } from '../../../phase2Flags';

/**
 * Part K control: turn the Package Builder on or off. Default OFF. When ON, a
 * "Package Rates" screen appears in Settings (My Agency only) and the package
 * builder becomes available. Flipping it only changes what is shown — no data
 * is created or changed. Needs a page refresh to take effect.
 */
interface Props {
  canManageData: boolean;
}

export const PackageBuilderCard: React.FC<Props> = ({ canManageData }) => {
  const [on, setOn] = useState<boolean>(packageBuilderEnabled());
  const [justChanged, setJustChanged] = useState(false);

  const toggle = (next: boolean) => {
    setPackageBuilder(next);
    setOn(next);
    setJustChanged(true);
  };

  return (
    <SettingsSectionCard
      title="Package Builder (My Agency)"
      description="A pricing tool that works out a package price from your hours, costs and margin. My Agency only — never shown to clients or staff."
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
            <span className="font-semibold text-text-base">Turn on the Package Builder</span>
            <span className="block text-xs text-text-muted">
              When ON: a "Package Rates" screen appears in Settings → Modules. When OFF: nothing changes.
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
