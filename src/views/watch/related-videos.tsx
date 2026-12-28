import { useMemo, useState } from 'react';
import { useFeed, type Comment, type CommentsFilter, type CommunityIdentifier } from '@bitsocial/bitsocial-react-hooks';
import { FeedStatus } from '../../components/feed-status';
import { VideoCard } from '../../components/video-card';
import { useFormat } from '../../hooks/use-format';
import { useListFilter } from '../../hooks/use-list-filter';
import { useSettledFeed } from '../../hooks/use-settled-feed';
import { getChannelIdentifier, HOME_COMMUNITIES } from '../../lib/channels';
import { rankRelated, type RelatedReason } from '../../lib/related';
import { videoPostsFilter } from '../../lib/video-sources';
import styles from './watch.module.css';

const PAGE_SIZE = 20;

type Tab = 'all' | 'channel';

interface RelatedVideosProps {
  channelAddress: string;
  channelTitle: string;
  videoCid: string;
  /** The video on screen, which the others are compared with. */
  current: Comment;
}

interface RelatedListProps extends Omit<RelatedVideosProps, 'channelTitle'> {
  tab: Tab;
  communities: CommunityIdentifier[];
  filter: CommentsFilter;
}

/** One tab's videos. Key it by tab and filter: each feed settles its order once. */
const RelatedList = ({ tab, communities, filter, channelAddress, videoCid, current }: RelatedListProps) => {
  const { t, language } = useFormat();
  const sortType = tab === 'all' ? 'hot' : 'new';
  const { title, content } = current;
  const result = useFeed({ communities, sortType, postsPerPage: PAGE_SIZE, filter });
  const { hasMore, loadMore } = result;
  const feed = useSettledFeed(result.feed, communities.length, sortType);
  const videos = useMemo(() => {
    const others = feed.filter((candidate) => candidate.cid !== videoCid);
    return tab === 'all' ? rankRelated({ title, content, communityAddress: channelAddress }, others) : others.map((post) => ({ post, reason: undefined }));
  }, [feed, videoCid, tab, title, content, channelAddress]);
  const explain = (reason: RelatedReason | undefined) => {
    if (reason?.kind === 'topic') return t('related_topic', { words: new Intl.ListFormat(language, { type: 'conjunction' }).format(reason.words) });
    return reason && t('related_channel');
  };

  return (
    <FeedStatus result={result} channelCount={communities.length}>
      <div className={styles.relatedList}>
        {videos.map(({ post, reason }) => (
          <VideoCard key={post.cid} post={post} layout='compact' showChannel={tab === 'all'} note={explain(reason)} />
        ))}
        {/* The feed is empty while it settles; after that, one that holds only the video on screen has no others. */}
        {feed.length === result.feed.length && videos.length === 0 && !hasMore && <p className={styles.relatedEmpty}>{t('no_other_videos')}</p>}
      </div>
      {hasMore && videos.length > 0 && (
        <button type='button' className={styles.showMore} onClick={() => void loadMore()}>
          {t('show_more')}
        </button>
      )}
    </FeedStatus>
  );
};

/**
 * The column next to the player. "All" takes the home channels' videos and puts those like the one on screen
 * first, each with the reason it is there (lib/related.ts); "From <channel>" lists the channel's newest. A
 * recommendation provider can replace the first one later (curation-and-discovery.md).
 */
export const RelatedVideos = ({ channelTitle, ...video }: RelatedVideosProps) => {
  const { t } = useFormat();
  const { channelAddress } = video;
  const [tab, setTab] = useState<Tab>('all');
  const communities = useMemo(() => (tab === 'all' ? HOME_COMMUNITIES : [getChannelIdentifier(channelAddress)]), [tab, channelAddress]);
  const filter = useListFilter(videoPostsFilter, { communities });

  return (
    <aside className={styles.secondary} aria-label={t('related_videos')}>
      <div className={styles.relatedChips} role='group' aria-label={t('show')}>
        <button type='button' className={styles.relatedChip} aria-pressed={tab === 'all'} onClick={() => setTab('all')}>
          {t('all')}
        </button>
        <button type='button' className={styles.relatedChip} aria-pressed={tab === 'channel'} onClick={() => setTab('channel')}>
          {t('from_channel', { channel: channelTitle })}
        </button>
      </div>
      <RelatedList key={`${tab}:${filter.key}`} tab={tab} communities={communities} filter={filter} {...video} />
    </aside>
  );
};
