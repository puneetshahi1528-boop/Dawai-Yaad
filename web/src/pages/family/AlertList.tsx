import React from 'react';
import { EmptyState } from '../../design/components/EmptyState';

export interface AlertItem {
  id: number;
  type: string;
  message: string;
  acknowledged: number;
  created_at: string;
}

interface AlertListProps {
  alerts: AlertItem[];
  onAcknowledge: (id: number) => void;
}

const typeIcons: Record<string, string> = {
  red_flag: '🚨',
  symptom: '⚠️',
  missed_dose: '💊',
  general: '📞',
};

export const AlertList: React.FC<AlertListProps> = ({ alerts, onAcknowledge }) => {
  if (alerts.length === 0) {
    return <EmptyState icon="🛡️" message="No alerts — everything looks good!" />;
  }

  return (
    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
      {alerts.map((a) => (
        <div
          key={a.id}
          className={`p-3 rounded-xl border flex items-start justify-between gap-3 ${
            a.acknowledged
              ? 'bg-neutral-50 dark:bg-neutral-900/40 border-neutral-200 dark:border-neutral-700 opacity-70'
              : a.type === 'red_flag'
              ? 'bg-red-50 dark:bg-red-900/30 border-red-400'
              : 'bg-amber-50 dark:bg-amber-900/20 border-amber-300'
          }`}
        >
          <div className="flex items-start gap-2 min-w-0">
            <span className="text-xl shrink-0">{typeIcons[a.type] || '🔔'}</span>
            <div className="min-w-0">
              <p className="text-sm font-semibold break-words">{a.message}</p>
              <p className="text-xs text-neutral-500 mt-0.5">{a.created_at}</p>
            </div>
          </div>
          {!a.acknowledged && (
            <button
              type="button"
              onClick={() => onAcknowledge(a.id)}
              className="shrink-0 px-3 py-1.5 text-xs font-bold rounded-lg bg-warm-500 text-white hover:bg-warm-600"
            >
              Acknowledge
            </button>
          )}
        </div>
      ))}
    </div>
  );
};
