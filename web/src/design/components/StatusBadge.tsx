import React from 'react';

interface StatusBadgeProps {
  status: 'taken' | 'missed' | 'pending' | 'snoozed' | string;
  size?: 'sm' | 'lg';
  lang?: string;
}

const config: Record<string, { bg: string; icon: string; hi: string; en: string }> = {
  taken: {
    bg: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
    icon: '✅',
    hi: 'ली',
    en: 'Taken',
  },
  missed: {
    bg: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
    icon: '❌',
    hi: 'छूटी',
    en: 'Missed',
  },
  pending: {
    bg: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    icon: '⏳',
    hi: 'बाकी',
    en: 'Pending',
  },
  snoozed: {
    bg: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
    icon: '⏰',
    hi: 'रुकी',
    en: 'Snoozed',
  },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'sm', lang = 'en' }) => {
  const c = config[status] || config.pending;
  const label = lang === 'hi' ? c.hi : c.en;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-semibold ${c.bg} ${
        size === 'lg' ? 'px-4 py-1.5 text-lg' : 'px-2.5 py-0.5 text-xs'
      }`}
    >
      <span>{c.icon}</span>
      <span>{label}</span>
    </span>
  );
};
