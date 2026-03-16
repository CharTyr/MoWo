import React, { ButtonHTMLAttributes, forwardRef } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  isLoading?: boolean;
  loadingText?: string;
  variant?: 'primary' | 'secondary' | 'outline';
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className = '', isLoading, loadingText, variant = 'primary', children, disabled, ...props }, ref) => {
    const baseClass = "sketchy-border flex items-center justify-center gap-2 px-4 py-3 text-base font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed";
    
    const variants = {
      primary: "bg-[var(--blueprint)] text-white hover:bg-[var(--blueprint-deep)] focus:ring-2 focus:ring-[var(--blueprint-tint)]",
      secondary: "bg-[var(--surface-secondary)] text-[var(--text-primary)] hover:bg-[var(--surface-deep)] focus:ring-2 focus:ring-[var(--surface-deep)]",
      outline: "bg-transparent border-2 border-[var(--blueprint)] text-[var(--blueprint)] hover:bg-[var(--blueprint-tint)] focus:ring-2 focus:ring-[var(--blueprint-tint)]"
    };

    return (
      <button
        ref={ref}
        disabled={isLoading || disabled}
        className={`${baseClass} ${variants[variant]} ${className}`}
        aria-busy={isLoading}
        {...props}
      >
        {isLoading && (
          <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
        )}
        {isLoading && loadingText ? loadingText : children}
      </button>
    );
  }
);
Button.displayName = 'Button';
