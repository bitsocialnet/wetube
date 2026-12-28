import type { ReactNode } from 'react';
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogTitle } from '@ui-sdk/react/dialog';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import styles from './ui.module.css';

interface AppDialogProps {
  title: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Off for forms and challenges, where a stray tap would lose work. */
  closeOnOutsidePress?: boolean;
  /** A selector for what to focus first; by default the dialog itself, so reading starts at its title. */
  initialFocus?: string;
  children: ReactNode;
}

/** The app's dialog: a titled sheet with a close button. */
export const AppDialog = ({ title, open, onOpenChange, closeOnOutsidePress = true, initialFocus = 'content', children }: AppDialogProps) => {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={onOpenChange} closeOnOutsidePress={closeOnOutsidePress}>
      <DialogBackdrop className={styles.backdrop} />
      <DialogContent className={styles.dialog} initialFocus={initialFocus}>
        <div className={styles.dialogHeader}>
          <DialogTitle className={styles.dialogTitle}>{title}</DialogTitle>
          <DialogClose className={styles.closeButton} aria-label={t('close')}>
            <X size={20} aria-hidden='true' />
          </DialogClose>
        </div>
        {children}
      </DialogContent>
    </Dialog>
  );
};
