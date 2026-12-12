import { useEffect, useEffectEvent, useRef } from 'react';
import type { VideoSource } from '../../lib/video-sources';
import { restorePlayback, watchPlaybackProgress, type PlaybackPosition } from './file-playback';
import styles from './player.module.css';

interface FilePlayerProps {
  source: VideoSource;
  hasAlternative: boolean;
  onAvailable: (source: VideoSource) => void;
  onFailed: (source: VideoSource) => void;
}

// Keeping the element for automatic fallbacks preserves the viewer's playback permission and volume.
// Explicit source selection and navigation mount a fresh player.
export const FilePlayer = ({ source, hasAlternative, onAvailable, onFailed }: FilePlayerProps) => {
  const element = useRef<HTMLVideoElement>(null);
  const position = useRef<PlaybackPosition>({ time: 0, playing: false });
  const pending = useRef<(PlaybackPosition & { seekingOn?: string }) | undefined>(undefined);
  const initialDuration = useRef(0);

  const fail = (media: HTMLVideoElement) => {
    if (media.currentSrc && media.currentSrc !== media.src) return;
    // An intermediate mirror may fail before metadata arrives. Keep the original position for the next one.
    pending.current ??= { time: media.currentTime || position.current.time, playing: position.current.playing || !media.paused };
    onFailed(source);
  };

  const onStall = useEffectEvent(fail);
  useEffect(() => {
    const media = element.current;
    if (!media || !hasAlternative) return;
    const url = media.src;
    return watchPlaybackProgress(media, () => {
      if (media.src === url) onStall(media);
    });
  }, [source.playUrl, hasAlternative]);

  const loaded = (media: HTMLVideoElement) => {
    initialDuration.current = media.duration;
    const resume = pending.current;
    if (resume) {
      const result = restorePlayback(media, resume, hasAlternative);
      if (result === 'too-short') {
        onFailed(source);
        return;
      }
      position.current = { time: media.currentTime, playing: resume.playing && !media.paused };
      // Another mirror can fail while loading the byte range for this seek.
      pending.current = result === 'seeking' ? { ...resume, seekingOn: media.src } : undefined;
    }
    onAvailable(source);
  };

  return (
    <video
      ref={element}
      className={styles.media}
      src={source.playUrl}
      controls
      playsInline
      preload='metadata'
      onLoadStart={() => {
        position.current = { time: 0, playing: false };
        initialDuration.current = 0;
      }}
      onPlay={() => {
        position.current.playing = true;
      }}
      onPause={({ currentTarget: media }) => {
        if (media.error || media.ended || media.currentSrc !== media.src) return;
        position.current.playing = false;
        if (pending.current?.seekingOn === media.currentSrc) pending.current.playing = false;
      }}
      onTimeUpdate={({ currentTarget: media }) => {
        if (!media.error && media.readyState > 0) position.current.time = media.currentTime;
      }}
      onSeeked={({ currentTarget: media }) => {
        if (!media.error && !media.seeking && media.currentSrc === media.src && pending.current?.seekingOn === media.currentSrc) pending.current = undefined;
      }}
      onLoadedMetadata={({ currentTarget }) => loaded(currentTarget)}
      onError={({ currentTarget }) => fail(currentTarget)}
      onEnded={({ currentTarget: media }) => {
        if (hasAlternative && Number.isFinite(initialDuration.current) && media.currentTime + 1 < initialDuration.current) fail(media);
      }}
    />
  );
};
