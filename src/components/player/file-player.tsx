import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { VideoSource } from '../../lib/video-sources';
import { isAtEnd, restorePlayback, watchPlaybackProgress, type PlaybackPosition } from './file-playback';
import styles from './player.module.css';
import { needsStreamPlayer, playStream } from './stream';

// A host that accepts the connection and then sends nothing reports no error of its own.
const LOAD_TIMEOUT_MS = 10_000;

interface FilePlayerProps {
  source: VideoSource;
  /** Where the video is, tried in order before the source counts as failed. Empty while its host is being asked. */
  urls: string[];
  posterUrl: string | undefined;
  /** Where the video is and whether it should be playing; outlives this player, so the next source continues from it. */
  playbackRef: RefObject<PlaybackPosition>;
  /** Another source can take over, so give up on one that stops sending data. */
  hasAlternative: boolean;
  onAvailable: (source: VideoSource) => void;
  onFailed: (source: VideoSource) => void;
  onProgress: (time: number, duration: number) => void;
}

/**
 * Plays a video file or stream. The element stays when one file takes over from another, which keeps the viewer's
 * volume and the browser's permission to play. The poster fills the frame, since YouTube's thumbnails are
 * 4:3 with black bars; the video itself is never cropped.
 */
export const FilePlayer = ({ source, urls, posterUrl, playbackRef, hasAlternative, onAvailable, onFailed, onProgress }: FilePlayerProps) => {
  const element = useRef<HTMLVideoElement>(null);
  // True once the element is at the wanted position, so its clock describes the viewer's playback.
  const settled = useRef(false);
  const announcedDuration = useRef(0);
  const [started, setStarted] = useState(false);
  const [attempt, setAttempt] = useState({ playUrl: source.playUrl, index: 0 });
  const index = attempt.playUrl === source.playUrl ? attempt.index : 0;
  const url: string | undefined = urls[index];
  const streamUrl = url && needsStreamPlayer(url) ? url : undefined;
  const fileUrl = streamUrl ? undefined : url;
  const canMoveOn = hasAlternative || index + 1 < urls.length;

  const fail = () => {
    settled.current = false;
    if (index + 1 < urls.length) setAttempt({ playUrl: source.playUrl, index: index + 1 });
    else onFailed(source);
  };
  const onStuck = useEffectEvent(fail);

  // Losing its address does not stop a file: it would stay loaded, and could play on while the next source gets ready.
  useLayoutEffect(() => {
    const media = element.current;
    if (media && !fileUrl && media.networkState !== HTMLMediaElement.NETWORK_EMPTY) media.load();
  }, [fileUrl]);

  const openStream = useEffectEvent((media: HTMLVideoElement, address: string) => playStream(media, address, { start: playbackRef.current.time, onFailed: onStuck }));
  useEffect(() => {
    if (element.current && streamUrl) return openStream(element.current, streamUrl);
  }, [streamUrl]);

  useEffect(() => {
    const media = element.current;
    if (!media || !url || !canMoveOn) return;
    const loadTimer = window.setTimeout(() => {
      // A browser saving data may not have started loading a file; that is not the host's failure.
      if (media.readyState === HTMLMediaElement.HAVE_NOTHING && (streamUrl || media.networkState === HTMLMediaElement.NETWORK_LOADING)) onStuck();
    }, LOAD_TIMEOUT_MS);
    const stopWatching = watchPlaybackProgress(media, onStuck);
    return () => {
      window.clearTimeout(loadTimer);
      stopWatching();
    };
  }, [url, streamUrl, canMoveOn]);

  const isCurrent = (media: HTMLVideoElement) => !media.error && media.currentSrc === media.src;
  const report = (media: HTMLVideoElement) => {
    if (!settled.current || !isCurrent(media)) return;
    playbackRef.current.time = media.currentTime;
    onProgress(media.currentTime, media.duration);
  };

  return (
    <video
      ref={element}
      className={styles.media}
      data-poster={(posterUrl && !started) || undefined}
      src={fileUrl}
      poster={posterUrl}
      controls
      playsInline
      preload='metadata'
      onLoadStart={() => {
        settled.current = false;
        announcedDuration.current = 0;
      }}
      onLoadedMetadata={({ currentTarget: media }) => {
        announcedDuration.current = media.duration;
        const result = restorePlayback(media, playbackRef.current, canMoveOn);
        if (result === 'too-short') return fail();
        settled.current = result === 'ready';
        onAvailable(source);
      }}
      onSeeking={() => setStarted(true)}
      onSeeked={({ currentTarget: media }) => {
        if (!isCurrent(media)) return;
        settled.current = true;
        report(media);
      }}
      onPlay={() => {
        setStarted(true);
        playbackRef.current.playing = true;
      }}
      onPause={({ currentTarget: media }) => {
        if (!isCurrent(media) || media.ended) return;
        playbackRef.current.playing = false;
        report(media);
      }}
      onTimeUpdate={({ currentTarget: media }) => report(media)}
      onError={({ currentTarget: media }) => {
        // The stream player handles its own errors. For a file, this may be a late one from the file it replaced.
        if (streamUrl || (media.currentSrc && media.currentSrc !== media.src)) return;
        fail();
      }}
      onEnded={({ currentTarget: media }) => {
        // A download cut short ends early without an error; the stream player reports a missing part.
        if (canMoveOn && !streamUrl && Number.isFinite(announcedDuration.current) && !isAtEnd(media.currentTime, announcedDuration.current)) return fail();
        playbackRef.current.playing = false;
        report(media);
      }}
    />
  );
};
