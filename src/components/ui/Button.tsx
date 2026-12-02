import React from 'react';
import { twMerge } from 'tailwind-merge';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  className,
  disabled,
  ...props
}: ButtonProps) {
  const variantStyles = {
    primary:
      'bg-navy-950 text-white hover:bg-navy-850 active:bg-navy-950 disabled:bg-glacier-200 disabled:text-navy-400 shadow-sm',
    secondary:
      'bg-cobalt-600 text-white hover:bg-cobalt-700 active:bg-cobalt-700 disabled:bg-glacier-200 disabled:text-navy-400 shadow-sm',
    outline:
      'border border-glacier-300 text-navy-900 bg-white/90 hover:bg-white hover:border-cobalt-400 disabled:bg-glacier-100 disabled:text-navy-400',
    ghost:
      'text-navy-600 hover:bg-glacier-200/70 hover:text-navy-950 disabled:text-navy-400',
  };

  const sizeStyles = {
    sm: 'text-xs px-3.5 py-2 rounded-xl font-medium',
    md: 'text-sm px-4 py-2.5 rounded-xl font-medium',
    lg: 'text-sm px-6 py-3 rounded-xl font-semibold',
  };

  return (
    <button
      className={twMerge(
        'inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-cobalt-500/40 focus:ring-offset-1',
        variantStyles[variant],
        sizeStyles[size],
        className
      )}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <>
          <svg
            className="animate-spin -ml-1 mr-1.5 h-4 w-4 text-current"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            ></circle>
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8v8H4z"
            ></path>
          </svg>
          Processing...
        </>
      ) : (
        children
      )}
    </button>
  );
}
