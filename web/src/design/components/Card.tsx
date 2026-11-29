import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  padding?: 'sm' | 'md' | 'lg';
}

const padMap = {
  sm: 'p-3',
  md: 'p-4 sm:p-5',
  lg: 'p-6',
};

export const Card: React.FC<CardProps> = ({ children, className = '', padding = 'md' }) => {
  return (
    <div
      className={`bg-white dark:bg-neutral-800 rounded-2xl shadow-sm border border-warm-200 dark:border-neutral-700 ${padMap[padding]} ${className}`}
    >
      {children}
    </div>
  );
};
