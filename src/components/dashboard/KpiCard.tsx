import React from 'react';
import { cn } from '../../lib/utils';
import { Skeleton } from '../ui/primitives';

interface KpiCardProps {
  label: string;
  value: number | string;
  helper?: string;
  tone?: 'default' | 'slate' | 'warm' | 'success' | 'alert';
  loading?: boolean;
  onClick?: () => void;
}

export function KpiCard({
  label,
  value,
  helper,
  tone = 'default',
  loading = false,
  onClick,
}: KpiCardProps) {
  const valueTone = {
    default: 'text-[#302A27]',
    slate: 'text-[#314F6A]',
    warm: 'text-[#7E655D]',
    success: 'text-emerald-800',
    alert: 'text-[#C83E43]',
  }[tone];

  const accentBar = {
    default: 'bg-[#D1C3B5]',
    slate: 'bg-[#577A98]',
    warm: 'bg-[#7E655D]',
    success: 'bg-emerald-600/70',
    alert: 'bg-[#EE6166]',
  }[tone];

  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-dashed border-[#D1C3B5] bg-white/95 p-4 sm:p-5 text-left transition-all duration-200 hl-card-shadow',
        onClick && 'cursor-pointer hover:border-[#7E655D] hover:bg-[#FBF8F5] hover:-translate-y-0.5',
      )}
    >
      <span
        aria-hidden="true"
        className={cn('absolute inset-x-0 top-0 h-1 opacity-75 transition-opacity group-hover:opacity-100', accentBar)}
      />
      <span className="text-xs font-medium text-[#6E655F]">{label}</span>
      {loading ? (
        <Skeleton className="mt-2.5 h-8 w-16" />
      ) : (
        <span className={cn('mt-2 font-serif text-2xl sm:text-3xl font-bold tabular-nums', valueTone)}>
          {value}
        </span>
      )}
      {helper && <span className="mt-1.5 text-[11px] text-[#807873]">{helper}</span>}
    </Tag>
  );
}
