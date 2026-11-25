import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import { AlertCircle, CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

export interface AlertProps {
  type?: 'error' | 'success' | 'warning' | 'info';
  title?: string;
  message: string | React.ReactNode;
  dismissible?: boolean;
  onDismiss?: () => void;
  className?: string;
}

export function Alert({
  type = 'error',
  title,
  message,
  dismissible = true,
  onDismiss,
  className,
}: AlertProps) {
  const [visible, setVisible] = useState(true);

  if (!visible) return null;

  const handleClose = () => {
    setVisible(false);
    onDismiss?.();
  };

  const config = {
    error: {
      box: 'bg-red-50 border-l-4 border-red-500 text-red-800',
      icon: <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />,
      closeBtn: 'text-red-500 hover:bg-red-100',
    },
    success: {
      box: 'bg-green-50 border-l-4 border-green-500 text-green-800',
      icon: <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />,
      closeBtn: 'text-green-600 hover:bg-green-100',
    },
    warning: {
      box: 'bg-yellow-50 border-l-4 border-yellow-500 text-yellow-800',
      icon: <AlertTriangle className="w-5 h-5 text-yellow-600 shrink-0 mt-0.5" />,
      closeBtn: 'text-yellow-600 hover:bg-yellow-100',
    },
    info: {
      box: 'bg-blue-50 border-l-4 border-teal-700 text-blue-900',
      icon: <Info className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />,
      closeBtn: 'text-teal-700 hover:bg-blue-100',
    },
  };

  const current = config[type];

  return (
    <div
      role="alert"
      className={cn('rounded-r-lg p-4 shadow-xs flex items-start gap-3 transition-all', current.box, className)}
    >
      {current.icon}
      <div className="flex-1 text-sm">
        {title && <h5 className="font-semibold mb-0.5 tracking-tight">{title}</h5>}
        <div className="leading-relaxed">{message}</div>
      </div>
      {dismissible && (
        <button
          onClick={handleClose}
          type="button"
          aria-label="Dismiss alert"
          className={cn('rounded-md p-1 transition-colors shrink-0', current.closeBtn)}
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
