import type { ReactNode } from 'react';
import type { UseFeedResult } from '@bitsocial/bitsocial-react-hooks';
import { useLoadMore } from '../../hooks/use-load-more';
import { useTranslation } from 'react-i18next';
import { FeedStatus } from '../feed-status';
import { VideoCard } from '../video-card';
import styles from './video-grid.module.css';

interface VideoGridProps {
  result: UseFeedResult;
  channelCount: number;
  showNewVideos?: boolean;
  showChannel?: boolean;
  emptyMessage: ReactNode;
}

const SKELETON_COUNT = 8;

export const VideoGrid = ({ result, channelCount, showNewVideos, showChannel, emptyMessage }: VideoGridProps) => (
  <FeedStatus result={result} channelCount={channelCount} showNewVideos={showNewVideos}>
    <Grid result={result} showChannel={showChannel} emptyMessage={emptyMessage} />
  </FeedStatus>
);

const Grid = ({ result, showChannel = true, emptyMessage }: Pick<VideoGridProps, 'result' | 'showChannel' | 'emptyMessage'>) => {
  const { feed: posts, hasMore, loadMore } = result;
  const { t } = useTranslation();
  const sentinelRef = useLoadMore(hasMore, loadMore);

  if (posts.length === 0 && !hasMore) {
    return <div className={styles.empty}>{emptyMessage}</div>;
  }

  return (
    <>
      <div className={styles.grid}>
        {posts.map((post) => (
          <VideoCard key={post.cid} post={post} showChannel={showChannel} />
        ))}
        {posts.length === 0 &&
          Array.from({ length: SKELETON_COUNT }, (_, index) => (
            <div key={index} className={styles.skeleton} aria-hidden='true'>
              <div className={styles.skeletonThumbnail} />
              <div className={styles.skeletonLine} />
              <div className={styles.skeletonLineShort} />
            </div>
          ))}
      </div>
      {posts.length === 0 && (
        <p className={styles.status} role='status'>
          {t('loading_videos')}
        </p>
      )}
      {hasMore && <div key={posts.length} ref={sentinelRef} className={styles.sentinel} />}
    </>
  );
};
