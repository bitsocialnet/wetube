import { useRef, useState } from 'react';
import { useSubscribe } from '@bitsocial/bitsocial-react-hooks';
import { AlertDialog, AlertDialogBackdrop, AlertDialogClose, AlertDialogContent, AlertDialogTitle, createConfirm } from '@ui-sdk/react/alert-dialog';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { getChannelIdentifier } from '../../lib/channels';
import styles from './subscribe-button.module.css';

interface SubscribeButtonProps {
  channelAddress: string;
  /** Named in the "Unsubscribe from…?" question. */
  channelTitle: string;
  /** 40px on the channel page, 36px next to a video, as on YouTube. */
  size?: 'medium' | 'large';
}

/**
 * YouTube's Subscribe button. Once subscribed it reads "Subscribed" and asks before unsubscribing. The
 * subscription is the account's list of communities (useSubscribe), kept by this browser's Bitsocial account;
 * nothing is published.
 */
export const SubscribeButton = ({ channelAddress, channelTitle, size = 'medium' }: SubscribeButtonProps) => {
  const { t } = useTranslation();
  // Subscriptions store exact addresses. A viewer may already follow the other address, or both.
  const { name, publicKey } = getChannelIdentifier(channelAddress);
  const current = useSubscribe({ communityAddress: channelAddress });
  const alternate = useSubscribe({ communityAddress: channelAddress === name ? publicKey : name });
  const followed = [current, alternate].filter((subscription) => subscription.subscribed);
  const [confirm] = useState(() => createConfirm());
  // Unsubscribing replaces the button with Subscribe; focus follows it there once.
  const focusSubscribe = useRef(false);

  const askToUnsubscribe = async () => {
    if (!(await confirm())) return;
    focusSubscribe.current = true;
    await Promise.all(followed.map((subscription) => subscription.unsubscribe()));
  };

  return (
    <span className={styles.root} data-size={size}>
      {followed.length > 0 ? (
        <button type='button' className={styles.subscribed} aria-haspopup='dialog' title={t('unsubscribe')} onClick={() => void askToUnsubscribe()}>
          <Check size={18} aria-hidden='true' />
          {t('subscribed')}
        </button>
      ) : (
        <button
          ref={(node) => {
            if (!node || !focusSubscribe.current) return;
            focusSubscribe.current = false;
            node.focus();
          }}
          type='button'
          className={styles.subscribe}
          disabled={current.state !== 'ready'}
          onClick={() => void current.subscribe()}
        >
          {t('subscribe')}
        </button>
      )}
      <AlertDialog controller={confirm.controller}>
        <AlertDialogBackdrop className={styles.backdrop} />
        <AlertDialogContent className={styles.confirm}>
          <AlertDialogTitle className={styles.confirmTitle} dir='auto'>
            {t('unsubscribe_from', { channel: channelTitle })}
          </AlertDialogTitle>
          <div className={styles.confirmActions}>
            <AlertDialogClose className={styles.textButton}>{t('cancel')}</AlertDialogClose>
            <AlertDialogClose className={`${styles.textButton} ${styles.confirmButton}`} value='confirm'>
              {t('unsubscribe')}
            </AlertDialogClose>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </span>
  );
};
