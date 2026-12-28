import { useState } from 'react';
import { useFeed, type CommunityIdentifier } from '@bitsocial/bitsocial-react-hooks';
import { useTranslation } from 'react-i18next';
import { VideoGrid } from '../../components/video-grid';
import { useListFilter } from '../../hooks/use-list-filter';
import { videoPostsFilter } from '../../lib/video-sources';
import styles from './channel.module.css';

// YouTube's Latest and Popular. Popular ranks by likes until view counts exist; pkc-js has no oldest-first
// post sort, so YouTube's Oldest is left out.
const SORTS = ['new', 'topAll'] as const;
type Sort = (typeof SORTS)[number];

interface ChannelVideosProps {
  channelAddress: string;
  communities: CommunityIdentifier[];
  /** The viewer has a role here, so nothing is held back from them. */
  runsChannel: boolean;
}

/** The Videos tab: every video of the channel, and nothing else it posts. */
export const ChannelVideos = ({ channelAddress, communities, runsChannel }: ChannelVideosProps) => {
  const { t } = useTranslation();
  const labels: Record<Sort, string> = { new: t('latest'), topAll: t('popular') };
  const [sort, setSort] = useState<Sort>('new');
  const result = useFeed({ communities, sortType: sort, postsPerPage: 24, filter: useListFilter(videoPostsFilter, { runsChannel }) });

  return (
    <>
      <div className={styles.chips} role='group' aria-label={t('sort_videos')}>
        {SORTS.map((option) => (
          <button key={option} type='button' className={styles.chip} aria-pressed={sort === option} onClick={() => setSort(option)}>
            {labels[option]}
          </button>
        ))}
      </div>
      <VideoGrid
        key={`${channelAddress}:${sort}`}
        result={result}
        channelCount={1}
        sort={sort}
        showNewVideos={sort === 'new'}
        showChannel={false}
        emptyMessage={t('channel_no_videos')}
      />
    </>
  );
};
