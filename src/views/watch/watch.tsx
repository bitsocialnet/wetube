import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useIsAccountComment, type Comment } from '@bitsocial/bitsocial-react-hooks';
import { Check, Clock, Share2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ChannelAvatar } from '../../components/channel-avatar';
import { Comments } from '../../components/comments';
import { AdultGate, BlockedNotice, UnlistedNotice } from '../../components/notice';
import { Player } from '../../components/player';
import { SubscribeButton } from '../../components/subscribe-button';
import { VoteButtons } from '../../components/vote-buttons';
import type { useChannel } from '../../hooks/use-channel';
import { useChannelPost } from '../../hooks/use-channel-post';
import { canPublish, type ChannelRole } from '../../hooks/use-channel-role';
import { useDocumentTitle } from '../../hooks/use-document-title';
import { useIsSaved } from '../../hooks/use-watch-later';
import { channelPath, getChannelName, videoPath } from '../../lib/channels';
import { copyText } from '../../lib/clipboard';
import { getPreferences } from '../../lib/preferences';
import { getPosterUrl, getVideo, type Video } from '../../lib/video-sources';
import { getResumePosition, getWatchedVideo, recordPosition, recordWatch } from '../../lib/watch-history';
import { toggleWatchLater } from '../../lib/watch-later';
import { RelatedVideos } from './related-videos';
import { VideoDescription } from './video-description';
import { VideoMenu } from './video-menu';
import styles from './watch.module.css';

// Copies the page's link; the hash route is the whole address of the video.
const ShareButton = () => {
  const { t } = useTranslation();
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const share = () => {
    void copyText(window.location.href).then((copied) => {
      setState(copied ? 'copied' : 'failed');
      window.setTimeout(() => setState('idle'), 2000);
    });
  };
  return (
    <button type='button' className={styles.actionButton} onClick={share} aria-live='polite'>
      {state === 'copied' ? <Check size={20} aria-hidden='true' /> : <Share2 size={20} aria-hidden='true' />}
      {state === 'copied' ? t('link_copied') : state === 'failed' ? t('copy_failed') : t('share')}
    </button>
  );
};

interface WatchVideoProps {
  post: Comment;
  video: Video;
  channelAddress: string;
  channel: ReturnType<typeof useChannel>;
  role: ChannelRole | undefined;
}

const WatchVideo = ({ post, video, channelAddress, channel, role }: WatchVideoProps) => {
  const { t } = useTranslation();
  const cid = post.cid as string;
  const savedForLater = useIsSaved(cid);
  const own = useIsAccountComment({ comment: post });
  const { autoplay } = getPreferences();
  // Read once: the player moves the saved position while it plays.
  const [startAt] = useState(() => getResumePosition(getWatchedVideo(cid)));
  const channelTitle = getChannelName(channelAddress, channel.title);
  const title = video.title || t('untitled_video');

  useEffect(() => recordWatch({ cid, channelAddress }), [cid, channelAddress]);
  const onProgress = useCallback((time: number, duration: number) => recordPosition(cid, time, duration), [cid]);

  return (
    <>
      <Player sources={video.sources} title={title} posterUrl={getPosterUrl(video)} autoplay={autoplay} startAt={startAt} onProgress={onProgress}>
        {(sourcesButton) => (
          <div>
            <h1 className={styles.title} dir='auto'>
              {title}
            </h1>
            <div className={styles.ownerRow}>
              <div className={styles.owner}>
                <Link to={channelPath(channelAddress)} className={styles.ownerLink}>
                  <ChannelAvatar address={channelAddress} title={channelTitle} avatarUrl={channel.suggested?.avatarUrl} size={40} />
                  <span className={styles.ownerName} title={channelAddress}>
                    {channelTitle}
                  </span>
                </Link>
                {!canPublish(role) && <SubscribeButton channelAddress={channelAddress} channelTitle={channelTitle} />}
              </div>
              <div className={styles.actions}>
                <VoteButtons comment={post} variant='pill' />
                {sourcesButton}
                <ShareButton />
                <button type='button' className={styles.actionButton} aria-pressed={savedForLater} onClick={() => toggleWatchLater({ cid, channelAddress })}>
                  {savedForLater ? <Check size={20} aria-hidden='true' /> : <Clock size={20} aria-hidden='true' />}
                  {savedForLater ? t('saved') : t('watch_later')}
                </button>
                <VideoMenu post={post} channelAddress={channelAddress} own={own} moderates={Boolean(role)} />
              </div>
            </div>
            <UnlistedNotice channelAddress={channelAddress} own={Boolean(role)} />
          </div>
        )}
      </Player>
      <VideoDescription post={post} video={video} />
      <Comments post={post} moderates={Boolean(role)} />
    </>
  );
};

const Watch = () => {
  const { t } = useTranslation();
  const { channelHandle, videoCid = '' } = useParams();
  const { post, loaded, channel, channelAddress, role, block, movedTo, adult } = useChannelPost(channelHandle, videoCid);
  const video = useMemo(() => getVideo(post), [post]);
  useDocumentTitle(loaded && !block ? video?.title || t('untitled_video') : undefined);
  if (block) return <BlockedNotice entry={block} />;
  if (movedTo) return <Navigate to={videoPath(movedTo, videoCid)} replace />;

  return (
    <div className={styles.layout}>
      <div className={styles.primary}>
        {loaded && (post.deleted || post.removed) ? (
          <div className={styles.playerPlaceholder} role='status'>
            {post.deleted ? t('video_was_deleted') : t('video_was_removed')}
          </div>
        ) : loaded && video ? (
          <AdultGate key={videoCid} adult={adult}>
            <WatchVideo post={post} video={video} channelAddress={channelAddress} channel={channel} role={role} />
          </AdultGate>
        ) : (
          <div className={styles.playerPlaceholder} role='status'>
            {loaded ? t('no_playable_source') : post.error ? t('could_not_load_video', { error: post.error.message }) : t('loading_video_post')}
          </div>
        )}
      </div>
      <RelatedVideos
        key={channelAddress}
        channelAddress={channelAddress}
        channelTitle={getChannelName(channelAddress, channel.title)}
        current={post}
        videoCid={videoCid}
      />
    </div>
  );
};

export default Watch;
