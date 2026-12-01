import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import {
  Banknote,
  CreditCard,
  Landmark,
  PiggyBank,
  Smartphone,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { AccountType } from '../data';

const ACCOUNT_ICONS: Record<AccountType, LucideIcon> = {
  bank: Landmark,
  mobile: Smartphone,
  cash: Banknote,
  savings: PiggyBank,
  card: CreditCard,
  other: Wallet,
};

export function AccountIcon({ type, size = 17 }: { type: AccountType; size?: number }) {
  const Icon = ACCOUNT_ICONS[type];
  return <Icon size={size} strokeWidth={1.7} aria-hidden="true" />;
}

export function Dialog({
  title,
  subtitle,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => {
      // Never pull focus away from a field the user is already typing in.
      if (ref.current?.contains(document.activeElement)) return;
      const firstField = ref.current?.querySelector<HTMLElement>('input, textarea, select');
      (firstField || ref.current?.querySelector<HTMLElement>('button'))?.focus();
    }, 80);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeRef.current();
      if (event.key !== 'Tab') return;
      // Hidden elements (such as file inputs) cannot take focus, so they must not be trap ends.
      const focusables = [
        ...(ref.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), select, textarea, [tabindex="0"]'
        ) || []),
      ].filter(element => element.tabIndex >= 0 && element.getClientRects().length > 0);
      const first = focusables[0],
        last = focusables[focusables.length - 1];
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
      className="modal-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <motion.div
        ref={ref}
        className={`dialog ${wide ? 'wide-dialog' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10, scale: 0.98 }}
        transition={{ duration: 0.2 }}
      >
        <div className="dialog-heading">
          <div>
            <h2 id={titleId}>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close dialog">
            <X size={19} />
          </button>
        </div>
        <div className="dialog-body">{children}</div>
      </motion.div>
    </motion.div>,
    document.body
  );
}

export function Logo({ small = false }: { small?: boolean }) {
  return (
    <span className={`brand ${small ? 'small-brand' : ''}`}>
      <span className="brand-symbol">
        <i />
        <i />
        <i />
        <i />
      </span>
      <span>
        folio<span className="brand-period">.</span>
      </span>
    </span>
  );
}
