import { useCallback, useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { Layers } from 'lucide-react';
import { useStore } from 'zustand';
import { useFormat } from '../../hooks/use-format';
import type { VideoSource } from '../../lib/video-sources';
import { createSourceAvailabilityStore } from '../../stores/source-availability-store';
import { isAtEnd, type PlaybackPosition } from './file-playback';
import { getHostAnswer, getInitialPlayerState, getPlayingSource, getSourceStatus, playerReducer } from './player-state';
import { SourcePlayer } from './source-player';
import { SourcesDialog } from './sources-dialog';
import styles from './player.module.css';

const PROGRESS_INTERVAL_MS = 5_000;

interface PlayerProps {
  sources: VideoSource[];
  title: string;
  /** What a video file shows before it plays, when no source brings its own thumbnail. */
  posterUrl?: string;
  /** Start playing as soon as the browser allows it. */
  autoplay?: boolean;
  /** The second to start from, for a video watched before. */
  startAt?: number;
  /** Runs every few seconds of playback, and once more when the player goes away. Must be stable. */
  onProgress?: (time: number, duration: number) => void;
  /** What goes under the player. The sources button belongs to the player's state; the page places it. */
  children?: (sourcesButton: ReactNode) => ReactNode;
}

/**
 * Plays one of a video's sources and lets the viewer switch between them in a dialog. A source that fails or
 * stops sending data moves the player to the next one, which continues from the same second. Key this
 * component by video so its state resets.
 */
export const Player = ({ sources, title, posterUrl, autoplay = false, startAt = 0, onProgress, children }: PlayerProps) => {
  const { t, language } = useFormat();
  const [state, dispatch] = useReducer(playerReducer, sources, getInitialPlayerState);
  const playbackRef = useRef<PlaybackPosition>({ time: startAt, playing: autoplay });
  const [availability] = useState(createSourceAvailabilityStore);
  const answers = useStore(availability, (store) => store.answers);
  // A video its host says is gone counts as failed. React renders again with the next source before it shows this one.
  for (const candidate of sources) {
    if (getHostAnswer(answers, candidate) === 'unavailable' && !state.failedUrls.includes(candidate.playUrl))
      dispatch({ type: 'fail', playUrl: candidate.playUrl, sources });
  }
  const source = getPlayingSource(state, sources);
  const markFailed = useCallback((failed: VideoSource, hasEmbed = false) => dispatch({ type: 'fail', playUrl: failed.playUrl, sources, hasEmbed }), [sources]);
  const markAvailable = useCallback((available: VideoSource) => dispatch({ type: 'available', playUrl: available.playUrl }), []);
  const progress = useRef<{ time: number; duration: number; reportedAt: number }>({ time: 0, duration: 0, reportedAt: 0 });
  const selectSource = (chosen: VideoSource) => {
    // A video watched to its end starts over. Continuing from there, every other source would seem too short.
    if (isAtEnd(progress.current.time, progress.current.duration)) playbackRef.current.time = 0;
    playbackRef.current.playing = true;
    // Choosing a source tries it again, whatever its host said before.
    if (chosen.availabilityUrl) availability.getState().forget(chosen.availabilityUrl);
    dispatch({ type: 'select', playUrl: chosen.playUrl });
  };

  const recordProgress = useCallback(
    (time: number, duration: number) => {
      const now = Date.now();
      const due = now - progress.current.reportedAt >= PROGRESS_INTERVAL_MS;
      progress.current = { time, duration, reportedAt: due ? now : progress.current.reportedAt };
      if (due) onProgress?.(time, duration);
    },
    [onProgress],
  );
  useEffect(() => {
    const report = () => {
      const { time, duration } = progress.current;
      if (duration > 0) onProgress?.(time, duration);
    };
    // Closing a tab does not unmount the page.
    window.addEventListener('pagehide', report);
    return () => {
      window.removeEventListener('pagehide', report);
      report();
    };
  }, [onProgress]);

  if (!source) {
    return (
      <div className={styles.player}>
        <div className={styles.message}>{t('no_playable_source')}</div>
        {children?.(null)}
      </div>
    );
  }

  const hasFailed = (candidate: VideoSource) => state.failedUrls.includes(candidate.playUrl);
  const allFailed = sources.every(hasFailed);
  // A source that failed may have taken its thumbnail with it: YouTube answers a gray placeholder for a removed video.
  const poster = sources.find((candidate) => candidate.thumbnailUrl && !hasFailed(candidate))?.thumbnailUrl ?? posterUrl;
  const skipped = sources.filter((candidate) => candidate !== source && (hasFailed(candidate) || state.embedUrls.includes(candidate.playUrl)));
  const player = {
    source,
    playbackRef,
    hasAlternative: sources.some((candidate) => candidate !== source && !hasFailed(candidate)),
    onFailed: markFailed,
    onProgress: recordProgress,
  };

  return (
    <div className={styles.player}>
      <div className={styles.frame}>
        {allFailed ? (
          <div className={styles.message} role='alert'>
            {sources.length === 1 ? t('source_failed') : t('all_sources_failed', { number: sources.length })}
          </div>
        ) : (
          <SourcePlayer
            key={state.choices}
            {...player}
            embedOnly={state.embedUrls.includes(source.playUrl)}
            title={title}
            posterUrl={poster}
            availability={availability}
            onAvailable={markAvailable}
          />
        )}
      </div>
      {!allFailed && skipped.length > 0 && (
        <p className={styles.notice} role='status'>
          <Layers size={18} aria-hidden='true' />
          {t('playing_from', {
            failed: new Intl.ListFormat(language, { type: 'conjunction' }).format(skipped.map((candidate) => candidate.label)),
            source: source.label,
          })}
        </p>
      )}
      {children?.(
        <SourcesDialog
          sources={sources}
          current={allFailed ? undefined : source}
          availability={availability}
          getStatus={(candidate) => getSourceStatus(state, sources, candidate, getHostAnswer(answers, candidate))}
          onSelect={selectSource}
        />,
      )}
    </div>
  );
};
