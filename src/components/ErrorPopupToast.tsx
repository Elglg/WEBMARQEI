import React, { useEffect } from 'react';
import { AlertCircle, ArrowUpRight, X } from 'lucide-react';

interface ErrorPopupToastProps {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onClose: () => void;
  autoHideMs?: number;
}

export const ErrorPopupToast: React.FC<ErrorPopupToastProps> = ({
  message,
  actionLabel,
  onAction,
  onClose,
  autoHideMs = 5500
}) => {
  useEffect(() => {
    if (!message || autoHideMs <= 0) return;
    const timer = setTimeout(onClose, autoHideMs);
    return () => clearTimeout(timer);
  }, [message, autoHideMs, onClose]);

  if (!message) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="fixed top-4 left-1/2 -translate-x-1/2 z-[90] w-[calc(100%-1.5rem)] max-w-md pointer-events-auto"
    >
      <div className="bg-[#C62828] text-white rounded-2xl px-4 py-3.5 shadow-2xl border border-white/15 flex items-start gap-3">
        <div className="w-7 h-7 rounded-xl bg-white/15 flex items-center justify-center shrink-0 mt-0.5">
          <AlertCircle className="w-4 h-4 text-white" />
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-xs sm:text-sm font-bold leading-snug">{message}</p>
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-extrabold text-white/95 underline underline-offset-2 hover:text-white cursor-pointer"
            >
              <span>{actionLabel}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar aviso"
          className="w-7 h-7 rounded-lg text-white/80 hover:text-white hover:bg-white/15 flex items-center justify-center shrink-0 cursor-pointer transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
