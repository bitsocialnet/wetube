import type { ReactNode } from 'react';
import type { UseFeedResult } from '@bitsocial/bitsocial-react-hooks';
import { Button } from '@ui-sdk/react/button';
import { ArrowUp, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import styles from './feed-status.module.css';

interface FeedStatusProps {
  result: UseFeedResult;
  channelCount: number;
  showNewVideos?: boolean;
  children?: ReactNode;
}

export const FeedStatus = ({ result, channelCount, showNewVideos, children }: FeedStatusProps) => {
  const { t } = useTranslation();
  const { state, feed, reset, communityKeysWithUnavailableSort, communityKeysWithNewerPosts } = result;
  // A terminal failure still has hasMore=true. Don't mount a pagination sentinel in that state.
  if (state === 'failed' && !feed.length) {
    return (
      <div className={styles.notice} role='status'>
        {t('feed_failed')}
        <Button className={styles.action} onClick={reset}>
          <RefreshCw size={16} aria-hidden='true' />
          {t('try_again')}
        </Button>
      </div>
    );
  }
  const unavailable = communityKeysWithUnavailableSort.length;
  const allUnavailable = unavailable > 0 && unavailable >= channelCount && !feed.length;
  return (
    <>
      {unavailable > 0 && (
        <p className={styles.notice} role='status'>
          {t('sort_unavailable')}
        </p>
      )}
      {showNewVideos && feed.length > 0 && communityKeysWithNewerPosts.length > 0 && (
        <Button className={styles.action} onClick={reset}>
          <ArrowUp size={16} aria-hidden='true' />
          {t('new_videos')}
        </Button>
      )}
      {!allUnavailable && children}
    </>
  );
};
