import { useMemo } from 'react';
import { useFeed, type CommunityIdentifier } from '@bitsocial/bitsocial-react-hooks';
import { useTranslation } from 'react-i18next';
import { FeedStatus } from '../../components/feed-status';
import { PostCard } from '../../components/post-card';
import { VideoCard } from '../../components/video-card';
import { useListFilter } from '../../hooks/use-list-filter';
import { useLoadMore } from '../../hooks/use-load-more';
import { channelSearchFilter } from '../../lib/channel-posts';
import { isPlayableVideoPost } from '../../lib/video-sources';
import styles from './channel.module.css';

interface ChannelSearchProps {
  communities: CommunityIdentifier[];
  /** The viewer has a role here, so nothing is held back from them. */
  runsChannel: boolean;
  query: string;
}

const SearchResults = ({ communities, query, runsChannel }: ChannelSearchProps) => {
  const { t } = useTranslation();
  const filter = useListFilter(
    useMemo(() => channelSearchFilter(query), [query]),
    { runsChannel },
  );
  const result = useFeed({ communities, sortType: 'new', postsPerPage: 20, filter });
  const { feed, hasMore, loadMore } = result;
  const sentinelRef = useLoadMore(hasMore, loadMore);

  return (
    <FeedStatus result={result} channelCount={1}>
      {feed.length === 0 && !hasMore ? (
        <p className={styles.empty}>{t('no_channel_results', { query })}</p>
      ) : (
        <div className={styles.results}>
          {feed.map((post) =>
            isPlayableVideoPost(post) ? <VideoCard key={post.cid} post={post} layout='list' showChannel={false} /> : <PostCard key={post.cid} post={post} />,
          )}
          {feed.length === 0 && (
            <p className={styles.loading} role='status'>
              {t('searching_channel')}
            </p>
          )}
          {hasMore && <div key={feed.length} ref={sentinelRef} className={styles.sentinel} />}
        </div>
      )}
    </FeedStatus>
  );
};

/** In-channel search results: videos as rows, posts as cards, newest first. */
export const ChannelSearch = ({ communities, query, runsChannel }: ChannelSearchProps) => {
  const { t } = useTranslation();
  return query ? (
    <SearchResults key={query} communities={communities} query={query} runsChannel={runsChannel} />
  ) : (
    <p className={styles.empty}>{t('search_channel_hint')}</p>
  );
};
