import { useFeed, type CommunityIdentifier } from '@bitsocial/bitsocial-react-hooks';
import { useTranslation } from 'react-i18next';
import { FeedStatus } from '../../components/feed-status';
import { PostCard } from '../../components/post-card';
import { VideoCard } from '../../components/video-card';
import { useListFilter } from '../../hooks/use-list-filter';
import { feedPostsFilter } from '../../lib/channel-posts';
import { channelSectionPath } from '../../lib/channels';
import { videoPostsFilter } from '../../lib/video-sources';
import { Shelf } from './shelf';
import styles from './channel.module.css';

const SKELETON_COUNT = 4;

interface ChannelHomeProps {
  channelAddress: string;
  communities: CommunityIdentifier[];
  /** The viewer has a role here, so nothing is held back from them. */
  runsChannel: boolean;
}

/** The Home tab: the channel's latest videos and latest posts, each in a shelf linking to its tab. */
export const ChannelHome = ({ channelAddress, communities, runsChannel }: ChannelHomeProps) => {
  const { t } = useTranslation();
  const videos = useFeed({ communities, sortType: 'new', postsPerPage: 12, filter: useListFilter(videoPostsFilter, { runsChannel }) });
  const posts = useFeed({ communities, sortType: 'new', postsPerPage: 6, filter: useListFilter(feedPostsFilter, { runsChannel }) });
  const loadingVideos = videos.feed.length === 0 && videos.hasMore;

  const feeds = [videos, posts];
  const empty = feeds.every((result) => result.state === 'succeeded' && !result.feed.length && !result.communityKeysWithUnavailableSort.length);

  // Both filters use the same channel and sort. Show a channel-wide problem only once.
  const bothFailed = feeds.every((result) => result.state === 'failed' && !result.feed.length);
  const bothUnavailable = feeds.every((result) => result.communityKeysWithUnavailableSort.length > 0 && !result.feed.length);
  if (bothFailed || bothUnavailable) {
    const reset = async () => {
      await Promise.all([videos.reset(), posts.reset()]);
    };
    return <FeedStatus result={{ ...videos, reset }} channelCount={1} />;
  }

  return (
    <>
      {empty && <p className={styles.empty}>{t('channel_no_videos_or_posts')}</p>}
      <FeedStatus result={videos} channelCount={1}>
        {(videos.feed.length > 0 || loadingVideos) && (
          <Shelf title={t('videos')} to={channelSectionPath(channelAddress, 'videos')} variant='videos'>
            {videos.feed.map((post) => (
              <div key={post.cid} className={styles.shelfItem}>
                <VideoCard post={post} showChannel={false} />
              </div>
            ))}
            {loadingVideos &&
              Array.from({ length: SKELETON_COUNT }, (_, index) => (
                <div key={index} className={styles.shelfItem} aria-hidden='true'>
                  <div className={styles.skeletonThumbnail} />
                </div>
              ))}
          </Shelf>
        )}
      </FeedStatus>
      <FeedStatus result={posts} channelCount={1}>
        {/* No placeholder while posts load: most channels have none, and the shelf would only flash. */}
        {posts.feed.length > 0 && (
          <Shelf title={t('posts')} to={channelSectionPath(channelAddress, 'posts')} variant='posts'>
            {posts.feed.map((post) => (
              <div key={post.cid} className={styles.shelfItem}>
                <PostCard post={post} layout='shelf' />
              </div>
            ))}
          </Shelf>
        )}
      </FeedStatus>
    </>
  );
};
