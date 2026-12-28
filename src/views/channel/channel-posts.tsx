import { useFeed, type CommunityIdentifier } from '@bitsocial/bitsocial-react-hooks';
import { useTranslation } from 'react-i18next';
import { FeedStatus } from '../../components/feed-status';
import { PostCard } from '../../components/post-card';
import { useListFilter } from '../../hooks/use-list-filter';
import { useLoadMore } from '../../hooks/use-load-more';
import { feedPostsFilter } from '../../lib/channel-posts';
import styles from './channel.module.css';

/** The Posts tab: the channel's text, image and link posts, newest first, without its videos. */
export const ChannelPosts = ({ communities, runsChannel }: { communities: CommunityIdentifier[]; runsChannel: boolean }) => {
  const { t } = useTranslation();
  const result = useFeed({ communities, sortType: 'new', postsPerPage: 10, filter: useListFilter(feedPostsFilter, { runsChannel }) });
  const { feed, hasMore, loadMore } = result;
  const sentinelRef = useLoadMore(hasMore, loadMore);

  return (
    <FeedStatus result={result} channelCount={1}>
      {feed.length === 0 && !hasMore ? (
        <p className={styles.empty}>{t('channel_no_posts')}</p>
      ) : (
        <div className={styles.postList}>
          {feed.map((post) => (
            <PostCard key={post.cid} post={post} />
          ))}
          {feed.length === 0 && (
            <p className={styles.loading} role='status'>
              {t('loading_posts')}
            </p>
          )}
          {hasMore && <div key={feed.length} ref={sentinelRef} className={styles.sentinel} />}
        </div>
      )}
    </FeedStatus>
  );
};
