import React from 'react';
import { cn } from '@/lib/utils';

export function Table({ className, children, ...props }: React.TableHTMLAttributes<HTMLTableElement>) {
  return (
    <div className="w-full overflow-x-auto">
      <table className={cn('w-full text-left text-sm text-gray-700 border-collapse', className)} {...props}>
        {children}
      </table>
    </div>
  );
}

export function TableHeader({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead
      className={cn('bg-gray-50 text-gray-500 text-xs uppercase font-semibold tracking-wider border-b border-gray-200', className)}
      {...props}
    >
      {children}
    </thead>
  );
}

export function TableBody({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <tbody className={cn('divide-y divide-gray-100 bg-white', className)} {...props}>
      {children}
    </tbody>
  );
}

export function TableRow({
  className,
  children,
  isClickable,
  ...props
}: React.HTMLAttributes<HTMLTableRowElement> & { isClickable?: boolean }) {
  return (
    <tr
      className={cn(
        'transition-colors hover:bg-gray-50/80',
        isClickable && 'cursor-pointer hover:bg-teal-50/30',
        className
      )}
      {...props}
    >
      {children}
    </tr>
  );
}

export function TableHead({
  className,
  align = 'left',
  children,
  ...props
}: React.ThHTMLAttributes<HTMLTableCellElement> & { align?: 'left' | 'center' | 'right' }) {
  const alignClasses = {
    left: 'text-left',
    center: 'text-center',
    right: 'text-right',
  };

  return (
    <th
      className={cn('px-4 py-3.5 select-none font-semibold text-gray-600', alignClasses[align], className)}
      {...props}
    >
      {children}
    </th>
  );
}

export function TableCell({
  className,
  align = 'left',
  isMoney = false,
  children,
  ...props
}: React.TdHTMLAttributes<HTMLTableCellElement> & {
  align?: 'left' | 'center' | 'right';
  isMoney?: boolean;
}) {
  const effectiveAlign = isMoney ? 'right' : align;
  const alignClasses = {
    left: 'text-left',
    center: 'text-center',
    right: 'text-right font-mono',
  };

  return (
    <td className={cn('px-4 py-3.5 text-gray-800 align-middle', alignClasses[effectiveAlign], className)} {...props}>
      {children}
    </td>
  );
}
