import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useReportError } from '../../hooks/use-report-error';
import { useComment } from '@bitsocial/bitsocial-react-hooks';
import { Check, Clock, Share2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ChannelAvatar } from '../../components/channel-avatar';
import { Comments } from '../../components/comments';
import { Player } from '../../components/player';
import { SubscribeButton } from '../../components/subscribe-button';
import { useChannel } from '../../hooks/use-channel';
import { useDocumentTitle } from '../../hooks/use-document-title';
import { useIsSaved } from '../../hooks/use-watch-later';
import { channelPath, getChannelAddressFromHandle, getChannelIdentifier, shortAddress } from '../../lib/channels';
import { copyText } from '../../lib/clipboard';
import { getPosterUrl, getVideo } from '../../lib/video-sources';
import { toggleWatchLater } from '../../lib/watch-later';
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

const Watch = () => {
  const { t } = useTranslation();
  const { channelHandle, videoCid = '' } = useParams();
  const channelAddress = getChannelAddressFromHandle(channelHandle) ?? '';
  const community = useMemo(() => getChannelIdentifier(channelAddress), [channelAddress]);
  const post = useComment({ commentCid: videoCid, community });
  useReportError(post.error);
  const channel = useChannel(channelAddress);
  const video = useMemo(() => getVideo(post), [post]);
  const savedForLater = useIsSaved(videoCid);
  const loaded = Boolean(post.timestamp);
  const channelTitle = channel.title || shortAddress(channelAddress);
  const title = video?.title || t('untitled_video');
  useDocumentTitle(loaded ? title : undefined);

  return (
    <div className={styles.layout}>
      <div className={styles.primary}>
        {loaded && video ? (
          <>
            <Player key={videoCid} sources={video.sources} title={title} posterUrl={getPosterUrl(video)}>
              {(sourcesButton) => (
                <div>
                  <h1 className={styles.title} dir='auto'>
                    {title}
                  </h1>
                  <div className={styles.ownerRow}>
                    <div className={styles.owner}>
                      <Link to={channelPath(channelAddress)} className={styles.ownerLink}>
                        <ChannelAvatar address={channelAddress} title={channel.title} avatarUrl={channel.suggested?.avatarUrl} size={40} />
                        <span className={styles.ownerName} title={channelAddress}>
                          {channelTitle}
                        </span>
                      </Link>
                      <SubscribeButton channelAddress={channelAddress} channelTitle={channelTitle} />
                    </div>
                    <div className={styles.actions}>
                      {sourcesButton}
                      <ShareButton />
                      <button
                        type='button'
                        className={styles.actionButton}
                        aria-pressed={savedForLater}
                        onClick={() => toggleWatchLater({ cid: videoCid, channelAddress })}
                      >
                        {savedForLater ? <Check size={20} aria-hidden='true' /> : <Clock size={20} aria-hidden='true' />}
                        {savedForLater ? t('saved') : t('watch_later')}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </Player>
            <VideoDescription post={post} video={video} />
            <Comments post={post} />
          </>
        ) : (
          <div className={styles.playerPlaceholder} role='status'>
            {post.error ? t('could_not_load_video', { error: post.error.message }) : t('loading_video_post')}
          </div>
        )}
      </div>
      <RelatedVideos key={channelAddress} channelAddress={channelAddress} channelTitle={channelTitle} videoCid={videoCid} />
    </div>
  );
};

export default Watch;
