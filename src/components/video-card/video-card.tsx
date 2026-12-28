import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@ui-sdk/react/button';
import { Check, Clock, Layers } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useEditedComment, type Comment } from '@bitsocial/bitsocial-react-hooks';
import { useTranslation } from 'react-i18next';
import { useChannel } from '../../hooks/use-channel';
import { useFormat } from '../../hooks/use-format';
import { useHoverPreview } from '../../hooks/use-hover-preview';
import { useWatchedFraction } from '../../hooks/use-watch-history';
import { useIsSaved } from '../../hooks/use-watch-later';
import { useYouTubeUpdates } from '../../hooks/use-youtube-updates';
import { channelPath, getChannelName, videoPath } from '../../lib/channels';
import { preconnect } from '../../lib/preconnect';
import { toggleWatchLater } from '../../lib/watch-later';
import { withYouTubeJsApi, type YouTubeUpdate } from '../../lib/youtube-embed';
import { getPreviewSource, getVideo, type PreviewSource } from '../../lib/video-sources';
import { ChannelAvatar } from '../channel-avatar';
import styles from './video-card.module.css';

interface VideoCardProps {
  post: Comment;
  /** Show the channel name and avatar; off on a channel's own page. */
  showChannel?: boolean;
  /** Compact cards sit in the watch page's side column; list rows, with a description, in search results. */
  layout?: 'grid' | 'compact' | 'list';
  /** Why the video is in this list. */
  note?: string;
}

// Tries each thumbnail in turn, then a frame of a video file, then a placeholder with the host.
const Thumbnail = ({ urls, frameUrl, label }: { urls: string[]; frameUrl?: string; label?: string }) => {
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const fail = (failed: string) => setFailedUrls((current) => [...current, failed]);
  const url = urls.find((candidate) => !failedUrls.includes(candidate));
  if (url) {
    return (
      <img
        key={url}
        className={styles.thumbnailImage}
        src={url}
        alt=''
        loading='lazy'
        referrerPolicy='no-referrer'
        onError={() => fail(url)}
        // For a removed video YouTube answers 404 with a 120×90 gray placeholder, which browsers still display.
        onLoad={(event) => {
          if (url.startsWith('https://i.ytimg.com/') && event.currentTarget.naturalWidth === 120 && event.currentTarget.naturalHeight === 90) fail(url);
        }}
      />
    );
  }
  // preload='metadata' fetches only the parts of the file it needs.
  if (frameUrl && !failedUrls.includes(frameUrl)) {
    return (
      <video
        className={styles.thumbnailImage}
        src={`${frameUrl}#t=0.1`}
        preload='metadata'
        muted
        playsInline
        tabIndex={-1}
        // Many videos open on black, so the picture comes from a tenth of the way in, a minute at most.
        onLoadedMetadata={({ currentTarget }) => {
          if (Number.isFinite(currentTarget.duration)) currentTarget.currentTime = Math.min(currentTarget.duration / 10, 60);
        }}
        onError={() => fail(frameUrl)}
      />
    );
  }
  return (
    <span className={styles.thumbnailFallback}>
      <svg viewBox='0 0 24 24' width='28' height='28' aria-hidden='true'>
        <path d='M8 5v14l11-7z' fill='currentColor' />
      </svg>
      {label && <span>{label}</span>}
    </span>
  );
};

// After an embed's page loads, how long to wait before showing it anyway: a YouTube embed reports when it
// starts playing (useYouTubeUpdates), so its wait is only a fallback; Vimeo's covers its player start-up.
const EMBED_FALLBACK_MS = { youtube: 3000, vimeo: 1200 } as const;
// YouTube flashes a play/pause animation in the middle of the player as playback starts; wait it out.
const YOUTUBE_START_ANIMATION_MS = 400;

// Loads muted over the thumbnail while hidden, and shows once `visible` and playing, so the thumbnail
// never flashes black.
const Preview = ({ source, title, visible }: { source: PreviewSource; title: string; visible: boolean }) => {
  const { t } = useTranslation();
  const [ready, setReady] = useState(false);
  const [embedLoaded, setEmbedLoaded] = useState(false);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [youTubePlaying, setYouTubePlaying] = useState(false);
  const markReady = useCallback(() => setReady(true), []);
  const onYouTubeUpdate = useCallback((update: YouTubeUpdate) => {
    if (update.state === 'playing' || (update.currentTime ?? 0) > 0) setYouTubePlaying(true);
  }, []);
  const player = source.kind === 'iframe' ? source.player : undefined;
  const embedUrl = useMemo(() => (source.kind === 'iframe' && source.player === 'youtube' ? withYouTubeJsApi(source.url, window.location.origin) : source.url), [source]);
  useYouTubeUpdates(frameRef, embedLoaded && player === 'youtube', onYouTubeUpdate);
  useEffect(() => {
    if (!youTubePlaying) return;
    const timer = window.setTimeout(markReady, YOUTUBE_START_ANIMATION_MS);
    return () => window.clearTimeout(timer);
  }, [youTubePlaying, markReady]);
  useEffect(() => {
    if (!embedLoaded || !player) return;
    const timer = window.setTimeout(markReady, EMBED_FALLBACK_MS[player]);
    return () => window.clearTimeout(timer);
  }, [embedLoaded, player, markReady]);
  const shown = (visible && ready) || undefined;
  return source.kind === 'video' ? (
    <video
      className={styles.preview}
      data-shown={shown}
      src={source.url}
      muted
      autoPlay
      loop
      playsInline
      preload='auto'
      tabIndex={-1}
      aria-hidden='true'
      onPlaying={markReady}
    />
  ) : (
    <iframe
      ref={frameRef}
      className={styles.preview}
      data-shown={shown}
      data-player={player}
      src={embedUrl}
      title={t('preview_of', { title })}
      allow='autoplay; encrypted-media'
      sandbox='allow-scripts allow-same-origin'
      referrerPolicy={source.referrerPolicy}
      tabIndex={-1}
      aria-hidden='true'
      onLoad={() => setEmbedLoaded(true)}
    />
  );
};

const SaveButton = ({ cid, channelAddress, title }: { cid: string; channelAddress: string; title: string }) => {
  const { t } = useTranslation();
  const saved = useIsSaved(cid);
  const action = saved ? t('remove_watch_later') : t('watch_later');
  return (
    <Button
      className={styles.save}
      data-saved={saved || undefined}
      title={action}
      aria-label={action + ' · ' + title}
      onClick={() => toggleWatchLater({ cid, channelAddress })}
    >
      {saved ? <Check size={20} aria-hidden='true' /> : <Clock size={20} aria-hidden='true' />}
    </Button>
  );
};

// How far this browser has played the video, as on YouTube's thumbnails.
const WatchedBar = ({ cid }: { cid: string }) => {
  const { t } = useTranslation();
  const fraction = useWatchedFraction(cid);
  if (fraction === 0) return null;
  return (
    <span className={styles.watched}>
      <span className={styles.watchedBar} style={{ width: `${fraction * 100}%` }} aria-hidden='true' />
      <span className='visually-hidden'>{t('watched_percent', { percent: Math.round(fraction * 100) })}</span>
    </span>
  );
};

export const VideoCard = ({ post: listed, showChannel = true, layout = 'grid', note }: VideoCardProps) => {
  const { t, timeAgo, count } = useFormat();
  // A list keeps the version it loaded, so the viewer's own later edit or deletion is applied here.
  const { editedComment } = useEditedComment({ comment: listed });
  const post = editedComment ?? listed;
  const video = useMemo(() => getVideo(post), [post]);
  const channelAddress: string = post.communityAddress;
  const channel = useChannel(showChannel ? channelAddress : undefined, { onlyIfCached: true });
  // Grid and list cards preview on hover, as YouTube's home page does; the watch page's compact list does not.
  const previewSource = useMemo(() => (video && layout !== 'compact' ? getPreviewSource(video) : undefined), [video, layout]);
  const preview = useHoverPreview(Boolean(previewSource));
  // Connect to the preview's host while the card is on screen, so a hover starts with the connection open.
  useEffect(() => {
    if (!previewSource) return;
    preconnect(previewSource.url);
    if (previewSource.kind === 'iframe' && previewSource.url.includes('youtube-nocookie.com')) preconnect('https://www.youtube.com');
  }, [previewSource]);
  if (!video || !post.cid || !channelAddress || post.deleted || post.removed) return null;

  const href = videoPath(channelAddress, post.cid);
  const channelTitle = getChannelName(channelAddress, channel.title);
  const title = video.title || t('untitled_video');

  return (
    <article className={styles[layout === 'grid' ? 'card' : layout]}>
      <div className={styles.media}>
        {/* The title link is the accessible one; the thumbnail repeats it for pointer users. */}
        <Link to={href} className={styles.thumbnail} tabIndex={-1} aria-hidden='true' onPointerEnter={preview.onPointerEnter} onPointerLeave={preview.onPointerLeave}>
          <Thumbnail urls={video.thumbnailUrls} frameUrl={video.sources.find((source) => source.kind === 'file')?.playUrl} label={video.sources[0]?.label} />
          {preview.loading && previewSource && <Preview source={previewSource} title={title} visible={preview.visible} />}
        </Link>
        <WatchedBar cid={post.cid} />
        <SaveButton cid={post.cid} channelAddress={channelAddress} title={title} />
      </div>
      <div className={styles.details}>
        {showChannel && layout === 'grid' && (
          <Link to={channelPath(channelAddress)} className={styles.avatarLink} tabIndex={-1} aria-hidden='true'>
            <ChannelAvatar address={channelAddress} title={channelTitle} avatarUrl={channel.suggested?.avatarUrl} />
          </Link>
        )}
        <div className={styles.text}>
          <h3 className={styles.title} dir='auto'>
            <Link to={href}>{title}</Link>
          </h3>
          {showChannel && (
            <Link to={channelPath(channelAddress)} className={styles.channelName}>
              {channelTitle}
            </Link>
          )}
          <p className={styles.stats}>
            {/* What sets a WeTube video apart: how many places it plays from, or the one host it depends on. */}
            {video.sources.length === 1 ? (
              video.sources[0].label
            ) : (
              <span className={styles.sources}>
                <Layers size={14} aria-hidden='true' />
                {t('x_sources', { number: count(video.sources.length) })}
              </span>
            )}
            {post.timestamp ? ` · ${timeAgo(post.timestamp)}` : ''}
          </p>
          {note && <p className={styles.note}>{note}</p>}
          {layout === 'list' && video.description && <p className={styles.description}>{video.description}</p>}
        </div>
      </div>
    </article>
  );
};
