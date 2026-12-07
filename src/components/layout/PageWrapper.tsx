import React from 'react';
import { cn } from '../../lib/utils';

interface PageWrapperProps {
  children: React.ReactNode;
  className?: string;
  title?: string;
  description?: string;
  actions?: React.ReactNode;
  maxWidthClass?: string;
}

/**
 * Shared global PageWrapper providing the Hidayat Library-inspired responsive
 * Islamic geometric vector pattern background, warm parchment gradients,
 * generous desktop left padding, and bold Playfair Display heading hierarchy.
 */
export function PageWrapper({
  children,
  className,
  title,
  description,
  actions,
  maxWidthClass = 'max-w-[1360px]',
}: PageWrapperProps) {
  return (
    <div
      className={cn(
        'page-wrapper-bg w-full px-4 py-6 pb-12 text-[#7E655D] lg:py-8 lg:pl-10 lg:pr-8 lg:pb-14',
        className,
      )}
    >
      <div className={cn('mx-auto w-full space-y-6 text-[#302A27]', maxWidthClass)}>
        {(title || description || actions) && (
          <div className="flex flex-col gap-3 border-b border-dashed border-[#D1C3B5] pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0 space-y-1.5">
              {title && (
                <h1 className="font-serif text-2xl font-bold tracking-tight text-[#7E655D] sm:text-3xl lg:text-[2.125rem] lg:leading-tight">
                  {title}
                </h1>
              )}
              {description && (
                <p className="max-w-2xl text-sm leading-relaxed text-[#6E655F]">{description}</p>
              )}
            </div>
            {actions && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
            )}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
