import React, { HTMLAttributes, forwardRef } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'sketchy' | 'blueprint';
}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ className = '', variant = 'sketchy', children, ...props }, ref) => {
    const variantClass = variant === 'sketchy' ? 'sketchy-card' : 'card-blueprint';
    
    return (
      <div
        ref={ref}
        className={`${variantClass} w-full max-w-[400px] mx-auto p-6 sm:p-8 flex flex-col gap-6 ${className}`}
        {...props}
      >
        {children}
      </div>
    );
  }
);
Card.displayName = 'Card';
