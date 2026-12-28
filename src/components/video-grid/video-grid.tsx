import type { ReactNode } from 'react';
import type { UseFeedResult } from '@bitsocial/bitsocial-react-hooks';
import { useLoadMore } from '../../hooks/use-load-more';
import { useSettledFeed } from '../../hooks/use-settled-feed';
import { useTranslation } from 'react-i18next';
import { FeedStatus } from '../feed-status';
import { VideoCard } from '../video-card';
import styles from './video-grid.module.css';

interface VideoGridProps {
  result: UseFeedResult;
  channelCount: number;
  /** The feed's sort type, so videos from several channels are in that order from the start. */
  sort: string;
  showNewVideos?: boolean;
  showChannel?: boolean;
  emptyMessage: ReactNode;
}

const SKELETON_COUNT = 8;

export const VideoGrid = ({ result, channelCount, sort, showNewVideos, showChannel, emptyMessage }: VideoGridProps) => (
  <FeedStatus result={result} channelCount={channelCount} showNewVideos={showNewVideos}>
    <Grid result={result} channelCount={channelCount} sort={sort} showChannel={showChannel} emptyMessage={emptyMessage} />
  </FeedStatus>
);

const Grid = ({ result, channelCount, sort, showChannel = true, emptyMessage }: Omit<VideoGridProps, 'showNewVideos'>) => {
  const { feed, hasMore, loadMore } = result;
  const posts = useSettledFeed(feed, channelCount, sort);
  const { t } = useTranslation();
  const sentinelRef = useLoadMore(hasMore, loadMore);

  if (feed.length === 0 && !hasMore) {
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
      {hasMore && posts.length === feed.length && <div key={posts.length} ref={sentinelRef} className={styles.sentinel} />}
    </>
  );
};
