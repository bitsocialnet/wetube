import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useSourceAvailability } from '../../hooks/use-source-availability';
import { useYouTubeUpdates } from '../../hooks/use-youtube-updates';
import { getEmbedUrl, reportsToPage } from '../../lib/embed-url';
import type { VideoSource } from '../../lib/video-sources';
import type { YouTubeUpdate } from '../../lib/youtube-embed';
import type { SourceAvailabilityStore } from '../../stores/source-availability-store';
import type { PlaybackPosition } from './file-playback';
import styles from './player.module.css';

const EMBED_SANDBOX = 'allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms allow-presentation allow-same-origin';
const EMBED_ALLOW = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
// How long YouTube's player may stay silent once its check has failed too, before WeTube takes YouTube as blocked.
const SILENCE_MS = 4_000;

interface EmbedPlayerProps {
  source: VideoSource;
  title: string;
  playbackRef: RefObject<PlaybackPosition>;
  hasAlternative: boolean;
  /** Where the host's own word on the video goes; the player acts on it. */
  availability: SourceAvailabilityStore;
  onFailed: (source: VideoSource) => void;
  onProgress: (time: number, duration: number) => void;
}

/**
 * Plays a source inside its host's own player. A removed video is noticed in two ways: the host's oEmbed or
 * API, and for YouTube the error its player reports, which also covers videos that oEmbed still lists. Mount
 * a new one per source: its address, with the start time, is fixed when it mounts.
 */
export const EmbedPlayer = ({ source, title, playbackRef, hasAlternative, availability, onFailed, onProgress }: EmbedPlayerProps) => {
  const frame = useRef<HTMLIFrameElement>(null);
  const heard = useRef(false);
  const duration = useRef(0);
  const hasMoved = useRef(false);
  const [loaded, setLoaded] = useState(false);
  const unreachable = useSourceAvailability(availability, source) === 'unreachable';
  const reports = reportsToPage(source);

  const open = useEffectEvent(() => {
    const { playing, time } = playbackRef.current;
    if (frame.current) frame.current.src = getEmbedUrl(source, { autoplay: playing, start: time, origin: window.location.origin });
  });
  useLayoutEffect(() => open(), []);

  const onUpdate = useCallback(
    (update: YouTubeUpdate) => {
      heard.current = true;
      if (update.failed) return onFailed(source);
      if (update.duration) duration.current = update.duration;
      if (update.state) playbackRef.current.playing = update.state === 'playing';
      // A player says 0 until it has reached its start time, so 0 means "back to the beginning" only after that.
      if (update.currentTime || (update.currentTime === 0 && hasMoved.current)) {
        hasMoved.current = true;
        playbackRef.current.time = update.currentTime;
        onProgress(update.currentTime, duration.current);
      }
    },
    [source, playbackRef, onFailed, onProgress],
  );
  useYouTubeUpdates(frame, reports && loaded, onUpdate);

  // The host did not answer its check. An extension can block the check alone, so a YouTube player that has
  // spoken counts as working; the other hosts serve the check and the player from the same place.
  const giveUp = useEffectEvent(() => {
    if (hasAlternative && navigator.onLine && !heard.current) onFailed(source);
  });
  useEffect(() => {
    if (!unreachable || (!reports && source.kind !== 'peertube')) return;
    const timer = window.setTimeout(giveUp, reports ? SILENCE_MS : 0);
    return () => window.clearTimeout(timer);
  }, [unreachable, reports, source.kind]);

  return (
    <iframe
      ref={frame}
      className={styles.media}
      title={`${title} (${source.label})`}
      allow={EMBED_ALLOW}
      allowFullScreen
      sandbox={EMBED_SANDBOX}
      // YouTube refuses to play an embed that sends no referrer, and PeerTube's player then fails to load
      // its preview image ("Invalid width to find appropriate image"). Both get the origin only.
      referrerPolicy={source.kind === 'youtube' || source.kind === 'peertube' ? 'origin' : 'no-referrer'}
      // The empty frame loads too, before it has an address.
      onLoad={({ currentTarget }) => currentTarget.src && setLoaded(true)}
    />
  );
};
