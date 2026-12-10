import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { RotateCcw, Trash2, AlertTriangle } from 'lucide-react';
import type { TrashedLead } from '../../types';

interface TrashModalProps {
  isOpen: boolean;
  onClose: () => void;
  trashedLeads: TrashedLead[];
  onRestore: (leadId: string) => void;
  onPurge: (leadId: string) => void;
  onEmptyTrash: () => void;
}

const daysLeft = (deletedAt: number): number => {
  const ms = deletedAt + 30 * 24 * 60 * 60 * 1000 - Date.now();
  return Math.max(0, Math.ceil(ms / (24 * 60 * 60 * 1000)));
};

const when = (ms: number): string => {
  const d = Math.floor((Date.now() - ms) / (24 * 60 * 60 * 1000));
  if (d <= 0) return 'today';
  if (d === 1) return 'yesterday';
  return `${d} days ago`;
};

/**
 * Step 11A: Trash / Recycle Bin for leads.
 * Deleted leads stay here for 30 days — one tap to Restore, or Delete forever.
 */
export const TrashModal: React.FC<TrashModalProps> = ({ isOpen, onClose, trashedLeads, onRestore, onPurge, onEmptyTrash }) => {
  const [confirmPurge, setConfirmPurge] = useState<string | null>(null); // leadId pending permanent delete
  const [confirmEmpty, setConfirmEmpty] = useState(false);
  if (!isOpen) return null;

  const sorted = [...trashedLeads].sort((a, b) => b.deletedAt - a.deletedAt);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={<span className="flex items-center gap-2"><Trash2 className="w-5 h-5" /> Trash — deleted leads</span>}
      size="2xl"
      footer={
        <div className="flex items-center justify-between w-full">
          <span className="text-xs text-slate-500 dark:text-slate-400">Leads are kept for 30 days, then removed automatically.</span>
          <div className="flex items-center gap-2">
            {sorted.length > 0 && (
              confirmEmpty ? (
                <>
                  <span className="text-xs text-red-600 font-semibold">Delete all forever?</span>
                  <Button variant="danger" size="sm" onClick={() => { onEmptyTrash(); setConfirmEmpty(false); }}>Yes, delete all</Button>
                  <Button variant="outline" size="sm" onClick={() => setConfirmEmpty(false)}>Cancel</Button>
                </>
              ) : (
                <Button variant="outline" size="sm" onClick={() => setConfirmEmpty(true)} className="text-red-600 border-red-200 hover:border-red-400">Empty trash</Button>
              )
            )}
            <Button variant="primary" size="sm" onClick={onClose}>Close</Button>
          </div>
        </div>
      }
    >
      {sorted.length === 0 ? (
        <div className="py-12 text-center text-slate-400 dark:text-slate-500">
          <Trash2 className="w-10 h-10 mx-auto mb-3 opacity-40" />
          <p className="font-semibold">Trash is empty.</p>
          <p className="text-sm">Deleted leads will appear here and can be restored within 30 days.</p>
        </div>
      ) : (
        <div className="space-y-2 max-h-[55vh] overflow-y-auto pr-1">
          {sorted.map((t) => {
            const dleft = daysLeft(t.deletedAt);
            return (
              <div key={t.lead.id} className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-700 p-3">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-800 dark:text-slate-100 truncate">{t.lead.name || 'Unnamed lead'}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {[t.lead.phone, t.lead.companyName, t.lead.source].filter(Boolean).join(' · ') || '—'}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Deleted {when(t.deletedAt)}{t.deletedBy ? ` by ${t.deletedBy}` : ''} · {dleft} day{dleft === 1 ? '' : 's'} left
                  </div>
                </div>
                {confirmPurge === t.lead.id ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs text-red-600 font-semibold inline-flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> Sure?</span>
                    <Button variant="danger" size="sm" onClick={() => { onPurge(t.lead.id); setConfirmPurge(null); }}>Delete forever</Button>
                    <Button variant="outline" size="sm" onClick={() => setConfirmPurge(null)}>No</Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button variant="outline" size="sm" leftIcon={<RotateCcw className="w-3.5 h-3.5" />} onClick={() => onRestore(t.lead.id)}>Restore</Button>
                    <button
                      type="button"
                      onClick={() => setConfirmPurge(t.lead.id)}
                      title="Delete forever"
                      className="h-8 w-8 grid place-items-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
};
