import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, X } from 'lucide-react';
import { ConfirmContext, type ConfirmOptions } from './confirmContext';

type ConfirmRequest = ConfirmOptions & {
  id: number;
  resolve: (confirmed: boolean) => void;
};

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const nextId = useRef(0);

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>(resolve => {
        nextId.current += 1;
        setRequest({ ...options, id: nextId.current, resolve });
      }),
    []
  );

  const settle = useCallback((confirmed: boolean) => {
    setRequest(current => {
      current?.resolve(confirmed);
      return null;
    });
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <AnimatePresence>
        {request && (
          <ConfirmDialog
            key={request.id}
            options={request}
            onCancel={() => settle(false)}
            onConfirm={() => settle(true)}
          />
        )}
      </AnimatePresence>
    </ConfirmContext.Provider>
  );
}

function ConfirmDialog({
  options,
  onCancel,
  onConfirm,
}: {
  options: ConfirmOptions;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const danger = options.danger !== false;

  // Keep the latest handlers without re-running the effect on every render.
  const cancelHandler = useRef(onCancel);
  cancelHandler.current = onCancel;
  const confirmHandler = useRef(onConfirm);
  confirmHandler.current = onConfirm;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Focus Cancel by default: the safe choice is one keypress away.
    const focusTimer = window.setTimeout(() => cancelRef.current?.focus(), 30);

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        cancelHandler.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusables = [
        ...(panelRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled)') || []),
      ].filter(element => element.getClientRects().length > 0);
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };

    document.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(focusTimer);
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', onKey);
      previous?.focus();
    };
  }, []);

  return createPortal(
    <motion.div
      className="modal-overlay confirm-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={event => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <motion.div
        ref={panelRef}
        className="dialog confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        transition={{ duration: 0.18 }}
      >
        <div className="confirm-heading">
          <span className={`confirm-icon ${danger ? 'confirm-icon-danger' : ''}`}>
            <AlertTriangle size={19} strokeWidth={1.8} />
          </span>
          <div className="confirm-copy">
            <h2 id={titleId}>{options.title}</h2>
            <div className="confirm-message">{options.message}</div>
          </div>
          <button
            className="icon-button confirm-close"
            onClick={onCancel}
            aria-label="Close dialog"
          >
            <X size={17} />
          </button>
        </div>
        <div className="confirm-actions">
          <button ref={cancelRef} className="button" onClick={onCancel}>
            {options.cancelLabel ?? 'Cancel'}
          </button>
          <button
            className={`button ${danger ? 'confirm-button-danger' : 'primary'}`}
            onClick={onConfirm}
          >
            {options.confirmLabel ?? 'Delete'}
          </button>
        </div>
      </motion.div>
    </motion.div>,
    document.body
  );
}
