import { createContext, useContext, type ReactNode } from 'react';

export type ConfirmOptions = {
  title: string;
  /** Body copy. May contain <strong> for names and counts. */
  message: ReactNode;
  /** Label of the confirming button. Defaults to "Delete". */
  confirmLabel?: string;
  /** Label of the dismissing button. Defaults to "Cancel". */
  cancelLabel?: string;
  /** Style the confirm button as destructive. Defaults to true. */
  danger?: boolean;
};

export type ConfirmFunction = (options: ConfirmOptions) => Promise<boolean>;

/** Kept apart from the component so Fast Refresh stays active while editing the dialog. */
export const ConfirmContext = createContext<ConfirmFunction | null>(null);

/**
 * Asks for confirmation in a styled dialog and resolves to the user's choice.
 * Replaces window.confirm so destructive actions look like the rest of the app.
 */
export function useConfirm() {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error('useConfirm must be used inside <ConfirmProvider>');
  return confirm;
}
