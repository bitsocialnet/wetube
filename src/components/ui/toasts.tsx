import { Toast, ToastAction, ToastDescription, ToastRegion, ToastTitle } from '@ui-sdk/react/toast';
import styles from './ui.module.css';

/** Where toast() messages show, once for the whole app. */
export const Toasts = () => (
  <ToastRegion className={styles.toasts}>
    {() => (
      <Toast className={styles.toast}>
        <div className={styles.toastText}>
          <ToastTitle />
          <ToastDescription className={styles.toastDescription} />
        </div>
        <ToastAction className={styles.toastAction} />
      </Toast>
    )}
  </ToastRegion>
);
