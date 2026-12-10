import React, { useState } from 'react';
import { SettingsSectionCard } from '../SettingsSectionCard';
import { workspacesEnabled, setWorkspaces } from '../../../phase2Flags';

/**
 * Client-CRM Upgrade — Step 1 control: turn the two-workspace split
 * (My Agency / Clients) on or off. Default OFF. Flipping it needs a page
 * refresh to take effect, and flips back instantly — it only changes what is
 * shown, never the data.
 */
interface Props {
  canManageData: boolean;
}

export const ClientCrmStep1Card: React.FC<Props> = ({ canManageData }) => {
  const [on, setOn] = useState<boolean>(workspacesEnabled());
  const [justChanged, setJustChanged] = useState(false);

  const toggle = (next: boolean) => {
    setWorkspaces(next);
    setOn(next);
    setJustChanged(true);
  };

  return (
    <SettingsSectionCard
      title="Client CRM — Step 1: My Agency / Clients split"
      description="Adds a switch at the top of the CRM to keep your own agency leads separate from your clients' leads. This only changes what is shown on screen — no lead is moved, created or deleted."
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
            <span className="font-semibold text-text-base">Show the My Agency / Clients switch</span>
            <span className="block text-xs text-text-muted">
              When ON: "My Agency" shows only your own leads; "Clients" shows client leads with a client picker. When OFF: the CRM looks exactly like today.
            </span>
          </span>
        </label>

        {justChanged && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 text-sm p-3">
            🔄 Please <b>refresh the page</b> for this to take effect. If anything looks off, come back and untick it — your data is never touched.
          </div>
        )}
      </div>
    </SettingsSectionCard>
  );
};
