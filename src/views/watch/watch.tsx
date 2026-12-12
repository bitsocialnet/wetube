import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useComment } from '@bitsocial/bitsocial-react-hooks';
import { Check, Clock, Share2, ThumbsDown, ThumbsUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ChannelAvatar } from '../../components/channel-avatar';
import { Comments } from '../../components/comments';
import { Player } from '../../components/player';
import { SignInPrompt } from '../../components/sign-in-prompt';
import { SubscribeButton } from '../../components/subscribe-button';
import { useChannel } from '../../hooks/use-channel';
import { useCanEditVideoMirrors } from '../../hooks/use-edit-video-mirrors';
import { useFormat } from '../../hooks/use-format';
import { useWatchLater } from '../../hooks/use-watch-later';
import { channelPath, getChannelAddressFromHandle, getChannelIdentifier, shortAddress } from '../../lib/channels';
import { copyText } from '../../lib/clipboard';
import type { ConfirmedMirrorEdit } from '../../lib/publish-video';
import { getVideo } from '../../lib/video-sources';
import { toggleWatchLater } from '../../lib/watch-later';
import { EditMirrorsDialog } from './edit-mirrors-dialog';
import { RelatedVideos } from './related-videos';
import { VideoDescription } from './video-description';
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
  videoCid: string;
  channelAddress: string;
  channel: ReturnType<typeof useChannel>;
  channelTitle: string;
}

const WatchVideo = ({ videoCid, channelAddress, channel, channelTitle }: WatchVideoProps) => {
  const { t, count } = useFormat();
  const community = useMemo(() => getChannelIdentifier(channelAddress), [channelAddress]);
  const post = useComment({ commentCid: videoCid, community });
  const canEdit = useCanEditVideoMirrors(post);
  const [preview, setPreview] = useState<ConfirmedMirrorEdit & { baseVersion: string }>();
  // The channel can distribute a different edit in the same second. Its next signed revision takes precedence.
  const remoteVersion: string = post.edit?.signature?.signature ?? post.content ?? '';
  const waitingForUpdate = preview && preview.baseVersion === remoteVersion && (preview.signature ?? preview.content) !== remoteVersion;
  if (preview && !waitingForUpdate) setPreview(undefined);
  const currentPost = useMemo(() => (preview && waitingForUpdate ? { ...post, content: preview.content } : post), [preview, waitingForUpdate, post]);
  const showConfirmedEdit = (edit: ConfirmedMirrorEdit) => setPreview({ ...edit, baseVersion: remoteVersion });
  const video = useMemo(() => getVideo(currentPost), [currentPost]);
  const savedForLater = useWatchLater().some((saved) => saved.cid === videoCid);
  const loaded = Boolean(post.timestamp);

  return (
    <div className={styles.primary}>
      {loaded && video ? (
        <Player sources={video.sources} title={video.title || t('untitled_video')}>
          <h1 className={styles.title} dir='auto'>
            {video.title || t('untitled_video')}
          </h1>
        </Player>
      ) : (
        <div className={styles.playerPlaceholder} role='status'>
          {post.error ? t('could_not_load_video', { error: post.error.message }) : t('loading_video_post')}
        </div>
      )}
      {loaded && video && (
        <>
          <div className={styles.ownerRow}>
            <div className={styles.owner}>
              <Link to={channelPath(channelAddress)} className={styles.ownerLink}>
                <ChannelAvatar address={channelAddress} title={channel.title} avatarUrl={channel.suggested?.avatarUrl} size={40} />
                <span className={styles.ownerText}>
                  <span className={styles.ownerName} title={channelAddress}>
                    {channelTitle}
                  </span>
                  {/* Bitsocial has no subscriber count yet: a subscription is a list kept by each account. */}
                  <span className={styles.ownerSubscribers} title={t('subscribers_unavailable')}>
                    {t('unknown_subscribers')}
                  </span>
                </span>
              </Link>
              <SubscribeButton channelAddress={channelAddress} channelTitle={channelTitle} />
            </div>
            <div className={styles.actions}>
              <div className={styles.votes}>
                <SignInPrompt
                  className={styles.voteButton}
                  label={t('like_label', { likes: post.upvoteCount === 1 ? t('one_like') : t('x_likes', { number: count(post.upvoteCount) }) })}
                  title={t('like_video_title')}
                  text={t('sign_in_to_vote')}
                >
                  <ThumbsUp size={20} aria-hidden='true' />
                  {count(post.upvoteCount)}
                </SignInPrompt>
                <span className={styles.voteDivider} aria-hidden='true' />
                <SignInPrompt
                  className={styles.voteButton}
                  label={t('dislike_label', {
                    dislikes: post.downvoteCount === 1 ? t('one_dislike') : t('x_dislikes', { number: count(post.downvoteCount) }),
                  })}
                  title={t('dislike_video_title')}
                  text={t('sign_in_to_vote')}
                >
                  <ThumbsDown size={20} aria-hidden='true' />
                  {count(post.downvoteCount)}
                </SignInPrompt>
              </div>
              {canEdit && <EditMirrorsDialog post={currentPost} channelAddress={channelAddress} onSaved={showConfirmedEdit} />}
              <ShareButton />
              <button type='button' className={styles.actionButton} aria-pressed={savedForLater} onClick={() => toggleWatchLater({ cid: videoCid, channelAddress })}>
                {savedForLater ? <Check size={20} aria-hidden='true' /> : <Clock size={20} aria-hidden='true' />}
                {savedForLater ? t('saved') : t('watch_later')}
              </button>
            </div>
          </div>
          <VideoDescription post={currentPost} video={video} />
          <Comments post={post} />
        </>
      )}
    </div>
  );
};

const Watch = () => {
  const { channelHandle, videoCid = '' } = useParams();
  const channelAddress = getChannelAddressFromHandle(channelHandle) ?? '';
  const channel = useChannel(channelAddress);
  const channelTitle = channel.title || shortAddress(channelAddress);
  return (
    <div className={styles.layout}>
      <WatchVideo key={videoCid} videoCid={videoCid} channelAddress={channelAddress} channel={channel} channelTitle={channelTitle} />
      <RelatedVideos key={channelAddress} channelAddress={channelAddress} channelTitle={channelTitle} videoCid={videoCid} />
    </div>
  );
};

export default Watch;
