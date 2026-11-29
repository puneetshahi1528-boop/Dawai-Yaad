import React from 'react';
import { EmptyState } from '../../design/components/EmptyState';

export interface NotificationItem {
  id: number;
  channel: string;
  recipient?: string;
  message: string;
  sent_at: string;
}

interface NotificationLogProps {
  notifications: NotificationItem[];
}

const channelIcon: Record<string, string> = {
  mock_whatsapp: '📱',
  mock_sms: '💬',
  in_app: '🔔',
  mock: '📱',
};

export const NotificationLog: React.FC<NotificationLogProps> = ({ notifications }) => {
  if (notifications.length === 0) {
    return <EmptyState icon="📱" message="No notifications sent yet." />;
  }

  return (
    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
      {notifications.map((n) => (
        <div
          key={n.id}
          className="p-2.5 rounded-xl bg-warm-50 dark:bg-neutral-900/50 border border-warm-200 dark:border-neutral-700 flex items-start gap-2.5"
        >
          <span className="text-lg shrink-0">{channelIcon[n.channel] || '📱'}</span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-warm-800 dark:text-warm-300">
                {n.channel.replace('mock_', 'Simulated ').toUpperCase()} → {n.recipient || 'Family'}
              </span>
              <span className="text-[11px] text-neutral-500 shrink-0">{n.sent_at}</span>
            </div>
            <p className="text-sm mt-0.5 break-words">{n.message}</p>
          </div>
        </div>
      ))}
    </div>
  );
};
