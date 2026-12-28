import { useState, type ReactNode } from 'react';
import { useAccount } from '@bitsocial/bitsocial-react-hooks';
import { CircleOff, EyeOff, Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { BlocklistEntry, BlockReason } from '../../data/blocklist';
import { REPOSITORY_URL } from '../../data/navigation';
import { usePreferences } from '../../hooks/use-preferences';
import { isListedChannel } from '../../lib/moderation';
import { setPreferences } from '../../lib/preferences';
import { ui } from '../ui';
import styles from './notice.module.css';

const MODERATION_URL = `${REPOSITORY_URL}/blob/master/moderation.md`;

/** In place of a channel or a post on this app's blocklist. */
export const BlockedNotice = ({ entry }: { entry: BlocklistEntry }) => {
  const { t } = useTranslation();
  const reasons: Record<BlockReason, string> = {
    illegal: t('block_reason_illegal'),
    copyright: t('block_reason_copyright'),
    privacy: t('block_reason_privacy'),
    malware: t('block_reason_malware'),
    spam: t('block_reason_spam'),
  };
  return (
    <section className={styles.page}>
      <CircleOff size={48} strokeWidth={1.5} aria-hidden='true' />
      <h1>{t('blocked_title')}</h1>
      <p>{t('blocked_note', { reason: reasons[entry.reason] })}</p>
      <a href={MODERATION_URL} target='_blank' rel='noopener noreferrer'>
        {t('how_moderation_works')}
      </a>
    </section>
  );
};

/** Asks before showing a post marked as adult, until the viewer turns the question off in the settings. */
export const AdultGate = ({ adult, children }: { adult: boolean; children: ReactNode }) => {
  const { t } = useTranslation();
  const { showAdult } = usePreferences();
  const [accepted, setAccepted] = useState(false);
  if (!adult || showAdult || accepted) return children;
  return (
    <section className={styles.page}>
      <EyeOff size={48} strokeWidth={1.5} aria-hidden='true' />
      <h1>{t('adult_title')}</h1>
      <p>{t('adult_note')}</p>
      <div className={styles.actions}>
        <button type='button' className={ui.primary} onClick={() => setAccepted(true)}>
          {t('adult_show')}
        </button>
        <button type='button' className={ui.secondary} onClick={() => setPreferences({ showAdult: true })}>
          {t('adult_always_show')}
        </button>
      </div>
    </section>
  );
};

/** One line on a channel that nobody has reviewed for this app, unless the viewer already follows it. */
export const UnlistedNotice = ({ channelAddress, own = false }: { channelAddress: string; own?: boolean }) => {
  const { t } = useTranslation();
  const subscriptions: string[] = useAccount()?.subscriptions ?? [];
  if (own || isListedChannel(channelAddress) || subscriptions.includes(channelAddress)) return null;
  return (
    <p className={styles.line}>
      <Info size={16} aria-hidden='true' />
      <span>
        {t('unlisted_channel')}{' '}
        <a href={MODERATION_URL} target='_blank' rel='noopener noreferrer'>
          {t('what_this_means')}
        </a>
      </span>
    </p>
  );
};
