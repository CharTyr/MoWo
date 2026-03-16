import React, { InputHTMLAttributes, forwardRef } from 'react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: string;
  label?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className = '', error, label, id, ...props }, ref) => {
    // Generate a unique ID if none provided and we need one for label/error linking
    const inputId = id || React.useId();
    const errorId = `${inputId}-error`;

    return (
      <div className="flex flex-col gap-1.5 w-full">
        {label && (
          <label htmlFor={inputId} className="text-sm font-medium text-[var(--text-secondary)]">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={`sketchy-border w-full px-4 py-3 text-base bg-[var(--surface-white)] outline-none focus:border-[var(--blueprint)] focus:ring-2 focus:ring-[var(--blueprint-tint)] disabled:bg-[var(--surface-secondary)] disabled:cursor-not-allowed transition-all ${
            error ? 'border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-200' : ''
          } ${className}`}
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          {...props}
        />
        {error && (
          <span id={errorId} className="text-sm text-red-500" role="alert">
            {error}
          </span>
        )}
      </div>
    );
  }
);
Input.displayName = 'Input';
