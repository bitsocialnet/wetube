import { useMemo } from 'react';
import { useComment, useCommunity, type Comment } from '@bitsocial/bitsocial-react-hooks';
import { useTranslation } from 'react-i18next';
import { useChannelKnown } from '../../hooks/use-channel-known';
import { usePreferences } from '../../hooks/use-preferences';
import { useReportError } from '../../hooks/use-report-error';
import { getChannelIdentifier } from '../../lib/channels';
import { getBlock, isAdultChannel, isAllowedInLists } from '../../lib/moderation';
import { isPlayableVideoPost } from '../../lib/video-sources';
import { ui } from '../ui';
import { VideoCard } from '../video-card';
import styles from './stored-videos.module.css';

export interface StoredVideo {
  cid: string;
  channelAddress: string;
}

interface StoredVideosProps {
  videos: StoredVideo[];
  /** Without these, a card that shows no video is left out: the list then holds other things too, such as liked comments. */
  removeLabel?: string;
  onRemove?: (video: StoredVideo) => void;
}

const StoredVideoCard = ({ video, removeLabel, onRemove }: { video: StoredVideo } & Pick<StoredVideosProps, 'removeLabel' | 'onRemove'>) => {
  const { t } = useTranslation();
  const { showAdult } = usePreferences();
  const { channelAddress, cid } = video;
  // Nothing is loaded for a video this app does not show.
  const loads = !/\.eth$/i.test(channelAddress) && !getBlock([channelAddress], cid);
  const community = useMemo(() => (loads ? getChannelIdentifier(channelAddress) : undefined), [loads, channelAddress]);
  const comment = useComment(community ? { commentCid: cid, community, autoUpdate: false } : undefined);
  useReportError(comment.error);
  // Nothing else on these pages loads the channel, which names the video's channel and says whether it is adult.
  const channel = useCommunity(community && { community, autoUpdate: false });
  const post = { ...comment, cid, communityAddress: comment.communityAddress ?? channelAddress, nsfw: comment.nsfw || isAdultChannel(channel) } as Comment;
  const channelKnown = useChannelKnown(channelAddress, channel);
  const listed = isAllowedInLists(post, showAdult);
  const playable = isPlayableVideoPost(post);
  if (listed && post.timestamp && playable && (showAdult || channelKnown)) return <VideoCard post={post} />;

  const unplayable = Boolean(post.timestamp) && !playable;
  if (!onRemove && (!listed || unplayable || !community)) return null;
  const getMessage = () => {
    if (!listed) return isAllowedInLists(post, true) ? t('adult_note') : t('blocked_title');
    const error = community ? comment.error?.message : channelAddress;
    if (error) return t('could_not_load_video', { error });
    return unplayable ? t('no_playable_source') : t('loading_video');
  };
  return (
    <article className={styles.unavailable}>
      <p role='status'>{getMessage()}</p>
      {onRemove && (
        <button type='button' className={ui.secondary} aria-label={`${removeLabel} · ${channelAddress} · ${cid}`} onClick={() => onRemove(video)}>
          {removeLabel}
        </button>
      )}
    </article>
  );
};

/** Videos this browser remembers by CID, each loaded from its channel's peers: Watch later, History, Liked videos. */
export const StoredVideos = ({ videos, removeLabel, onRemove }: StoredVideosProps) => (
  <div className={styles.grid}>
    {videos.map((video) => (
      <StoredVideoCard key={video.cid} video={video} removeLabel={removeLabel} onRemove={onRemove} />
    ))}
  </div>
);
