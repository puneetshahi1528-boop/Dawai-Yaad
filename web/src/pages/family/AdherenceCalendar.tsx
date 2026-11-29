import React from 'react';

export interface WeekDay {
  date: string;
  total: number;
  taken: number;
  missed: number;
  pending: number;
  snoozed: number;
}

interface AdherenceCalendarProps {
  days: WeekDay[];
}

export const AdherenceCalendar: React.FC<AdherenceCalendarProps> = ({ days }) => {
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
      {days.map((d) => {
        const dt = new Date(d.date + 'T00:00:00');
        const label = dayNames[dt.getDay()];
        const pct = d.total > 0 ? Math.round((d.taken / d.total) * 100) : null;

        let dotColor = 'bg-neutral-200 dark:bg-neutral-700 text-neutral-500';
        if (pct !== null) {
          if (pct >= 80) dotColor = 'bg-green-500 text-white';
          else if (pct >= 50) dotColor = 'bg-amber-400 text-amber-950';
          else if (d.taken === 0 && d.missed === 0 && d.pending > 0) {
            dotColor = 'bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 border border-amber-300';
          } else dotColor = 'bg-red-500 text-white';
        }

        return (
          <div key={d.date} className="flex flex-col items-center gap-1 p-1.5 rounded-xl bg-warm-50 dark:bg-neutral-900/50">
            <span className="text-[11px] font-semibold text-warm-800/70 dark:text-warm-300/70">{label}</span>
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold ${dotColor}`}
              title={`${d.date}: ${d.taken}/${d.total} taken`}
            >
              {d.total > 0 ? `${d.taken}/${d.total}` : '—'}
            </div>
            <span className="text-[10px] text-warm-800/60 dark:text-warm-400">{d.date.slice(5)}</span>
          </div>
        );
      })}
    </div>
  );
};
