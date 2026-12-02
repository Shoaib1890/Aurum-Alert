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
      'bg-gradient-to-r from-blush-500 via-pink-500 to-fuchsia-500 text-white hover:brightness-110 active:brightness-95 disabled:opacity-45 shadow-md shadow-blush-600/25',
    secondary:
      'bg-plum-800 text-plum-100 border border-blush-300/25 hover:bg-plum-700 hover:border-blush-400/40 disabled:opacity-45',
    outline:
      'border border-blush-300/25 text-plum-100 bg-plum-900/60 hover:bg-plum-800/80 hover:border-blush-400/45 disabled:opacity-45',
    ghost:
      'text-plum-300 hover:bg-plum-800/60 hover:text-white disabled:opacity-45',
  };

  const sizeStyles = {
    sm: 'text-xs px-3.5 py-2 rounded-xl font-medium',
    md: 'text-sm px-4 py-2.5 rounded-xl font-semibold',
    lg: 'text-sm px-6 py-3 rounded-xl font-semibold',
  };

  return (
    <button
      className={twMerge(
        'inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blush-400/50 focus:ring-offset-1 focus:ring-offset-plum-950',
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
