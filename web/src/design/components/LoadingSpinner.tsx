import React from 'react';

interface LoadingSpinnerProps {
  message?: string;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ message }) => {
  return (
    <div className="flex flex-col items-center justify-center p-8 gap-3" role="status" aria-label="Loading">
      <div className="w-10 h-10 border-4 border-warm-200 border-t-warm-500 rounded-full animate-spin" />
      {message && <p className="text-warm-800 dark:text-warm-200 font-medium">{message}</p>}
    </div>
  );
};
