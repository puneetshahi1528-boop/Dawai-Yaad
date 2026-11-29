import React from 'react';
import { EmptyState } from '../../design/components/EmptyState';

export interface InteractionItem {
  id: number;
  transcript: string;
  intent: string;
  confidence: number;
  response: string;
  created_at: string;
}

interface TranscriptListProps {
  interactions: InteractionItem[];
  privacyAllowed: boolean;
}

const intentColors: Record<string, string> = {
  taken: 'bg-green-100 text-green-800',
  snooze: 'bg-blue-100 text-blue-800',
  skip: 'bg-red-100 text-red-800',
  question: 'bg-purple-100 text-purple-800',
  symptom: 'bg-amber-100 text-amber-800',
  red_flag: 'bg-red-600 text-white',
  unknown: 'bg-neutral-100 text-neutral-700',
};

export const TranscriptList: React.FC<TranscriptListProps> = ({ interactions, privacyAllowed }) => {
  if (!privacyAllowed) {
    return (
      <div className="p-4 rounded-xl bg-neutral-100 dark:bg-neutral-900/50 text-center text-sm text-neutral-600 dark:text-neutral-400">
        🔒 Elder has not enabled voice transcript sharing.
      </div>
    );
  }

  if (interactions.length === 0) {
    return <EmptyState icon="🗣️" message="No voice interactions recorded yet." />;
  }

  return (
    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
      {interactions.map((item) => (
        <div
          key={item.id}
          className="p-2.5 rounded-xl bg-warm-50 dark:bg-neutral-900/50 border border-warm-200 dark:border-neutral-700"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold">“{item.transcript}”</span>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${intentColors[item.intent] || intentColors.unknown}`}>
              {item.intent}
            </span>
          </div>
          {item.response && (
            <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">→ {item.response}</p>
          )}
        </div>
      ))}
    </div>
  );
};
