import React from 'react';

interface BigButtonProps {
  onClick?: () => void;
  children: React.ReactNode;
  variant?: 'primary' | 'success' | 'danger' | 'warning' | 'ghost';
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
  fullWidth?: boolean;
  type?: 'button' | 'submit';
}

const variantClasses: Record<string, string> = {
  primary: 'bg-warm-500 hover:bg-warm-600 active:bg-warm-700 text-white shadow-md',
  success: 'bg-green-600 hover:bg-green-700 active:bg-green-800 text-white shadow-md',
  danger: 'bg-red-600 hover:bg-red-700 active:bg-red-800 text-white shadow-md',
  warning: 'bg-warm-100 hover:bg-warm-200 border-2 border-warm-500 text-warm-950 dark:bg-neutral-800 dark:text-warm-200',
  ghost: 'bg-transparent hover:bg-warm-100 dark:hover:bg-neutral-800 text-warm-950 dark:text-warm-200',
};

export const BigButton: React.FC<BigButtonProps> = ({
  onClick,
  children,
  variant = 'primary',
  disabled = false,
  className = '',
  ariaLabel,
  fullWidth = false,
  type = 'button',
}) => {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className={`min-h-touch min-w-touch px-5 py-3 rounded-2xl text-elder-btn font-bold transition-transform active:scale-95 focus:outline-none focus:ring-4 focus:ring-warm-400 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${
        variantClasses[variant]
      } ${fullWidth ? 'w-full' : ''} ${className}`}
    >
      {children}
    </button>
  );
};
