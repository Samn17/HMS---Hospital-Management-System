import React from 'react';
import { cn } from '@/lib/utils';

export type BadgeVariant =
  | 'pending'
  | 'paid'
  | 'cancelled'
  | 'teal'
  | 'info'
  | 'neutral'
  | 'purple'
  | 'default';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
  dot?: boolean;
}

export function Badge({
  className,
  variant = 'default',
  size = 'md',
  dot = false,
  children,
  ...props
}: BadgeProps) {
  const variants: Record<BadgeVariant, string> = {
    pending: 'bg-yellow-100 text-yellow-800 border border-yellow-200',
    paid: 'bg-green-100 text-green-800 border border-green-200',
    cancelled: 'bg-red-100 text-red-800 border border-red-200',
    teal: 'bg-teal-100 text-teal-800 border border-teal-200',
    info: 'bg-blue-100 text-blue-800 border border-blue-200',
    neutral: 'bg-gray-100 text-gray-800 border border-gray-200',
    purple: 'bg-purple-100 text-purple-800 border border-purple-200',
    default: 'bg-gray-100 text-gray-800 border border-gray-200',
  };

  const dotColors: Record<BadgeVariant, string> = {
    pending: 'bg-yellow-500',
    paid: 'bg-green-600',
    cancelled: 'bg-red-500',
    teal: 'bg-teal-600',
    info: 'bg-blue-500',
    neutral: 'bg-gray-400',
    purple: 'bg-purple-500',
    default: 'bg-gray-400',
  };

  const sizes = {
    sm: 'text-[11px] px-2 py-0.5 font-medium',
    md: 'text-xs px-2.5 py-1 font-semibold',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full capitalize leading-none tracking-wide',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {dot && <span className={cn('w-1.5 h-1.5 rounded-full', dotColors[variant])} />}
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string | undefined | null }) {
  if (!status) return null;
  const normalized = status.toUpperCase();

  let variant: BadgeVariant = 'neutral';
  let label = status;

  if (normalized === 'PAID' || normalized === 'DIRECTLY_PAID' || normalized === 'COMPLETED') {
    variant = 'paid';
    label = normalized === 'DIRECTLY_PAID' ? 'Directly Paid' : normalized;
  } else if (normalized === 'PENDING' || normalized === 'BOOKED' || normalized === 'IN_PROGRESS') {
    variant = 'pending';
    label = normalized;
  } else if (normalized === 'CANCELLED' || normalized === 'NO_SHOW') {
    variant = 'cancelled';
    label = normalized;
  } else if (normalized === 'CHECKED_IN' || normalized === 'IN_CONSULTATION') {
    variant = 'teal';
    label = normalized.replace('_', ' ');
  }

  return (
    <Badge variant={variant} dot>
      {label}
    </Badge>
  );
}
