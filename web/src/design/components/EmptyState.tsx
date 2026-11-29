import React from 'react';

interface EmptyStateProps {
  icon?: string;
  message: string;
  action?: { label: string; onClick: () => void };
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon = '📭', message, action }) => {
  return (
    <div className="flex flex-col items-center justify-center text-center p-6 gap-3 text-warm-800/80 dark:text-warm-200/80">
      <span className="text-4xl" aria-hidden="true">{icon}</span>
      <p className="text-base font-medium">{message}</p>
      {action && (
        <button
          onClick={action.onClick}
          className="mt-1 px-4 py-2 bg-warm-500 text-white rounded-xl font-semibold hover:bg-warm-600 transition"
        >
          {action.label}
        </button>
      )}
    </div>
  );
};
