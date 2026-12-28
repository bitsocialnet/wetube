import { useCallback, useReducer, useState, type ReactNode } from 'react';
import { Layers } from 'lucide-react';
import { useFormat } from '../../hooks/use-format';
import { useSourceAvailability } from '../../hooks/use-source-availability';
import type { VideoSource } from '../../lib/video-sources';
import { getSourceStatus, initialPlayerState, playerReducer } from './player-state';
import { SourcesDialog } from './sources-dialog';
import styles from './player.module.css';

interface PlayerProps {
  sources: VideoSource[];
  title: string;
  /** What a video file shows before it plays, when no source brings its own thumbnail. */
  posterUrl?: string;
  /** What goes under the player. The sources button belongs to the player's state; the page places it. */
  children?: (sourcesButton: ReactNode) => ReactNode;
}

const EMBED_SANDBOX = 'allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms allow-presentation allow-same-origin';
const EMBED_ALLOW = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';

interface FilePlayerProps {
  url: string;
  posterUrl: string | undefined;
  onAvailable: () => void;
  onError: () => void;
}

// The poster fills the frame, since YouTube's thumbnails are 4:3 with black bars; the video itself is never cropped.
const FilePlayer = ({ url, posterUrl, onAvailable, onError }: FilePlayerProps) => {
  const [started, setStarted] = useState(false);
  const start = () => setStarted(true);
  return (
    <video
      className={styles.media}
      data-poster={(posterUrl && !started) || undefined}
      src={url}
      poster={posterUrl}
      controls
      playsInline
      preload='metadata'
      onPlay={start}
      onSeeking={start}
      onLoadedMetadata={onAvailable}
      onError={onError}
    />
  );
};

/**
 * Plays one of a video's sources and lets the viewer switch between them in a dialog. A source that fails moves the player to the next one: a file reports its own load error, and an embed is
 * checked against its host's oEmbed or API (useSourceAvailability). Key this component by video so its
 * state resets.
 */
export const Player = ({ sources, title, posterUrl, children }: PlayerProps) => {
  const { t, language } = useFormat();
  const [state, dispatch] = useReducer(playerReducer, initialPlayerState);
  const source = sources[state.selectedIndex];
  const markFailed = useCallback((failed: VideoSource) => dispatch({ type: 'fail', playUrl: failed.playUrl, sources }), [sources]);
  const markAvailable = useCallback((available: VideoSource) => dispatch({ type: 'available', playUrl: available.playUrl }), []);
  const selectSource = useCallback((index: number) => dispatch({ type: 'select', index, playUrl: sources[index].playUrl }), [sources]);
  useSourceAvailability(source, markFailed, markAvailable);

  if (!source) {
    return (
      <div className={styles.player}>
        <div className={styles.message}>{t('no_playable_source')}</div>
        {children?.(null)}
      </div>
    );
  }

  const allFailed = sources.every((candidate) => state.failedUrls.includes(candidate.playUrl));
  // A source that failed may have taken its thumbnail with it: YouTube answers a gray placeholder for a removed video.
  const poster = sources.find((candidate) => candidate.thumbnailUrl && !state.failedUrls.includes(candidate.playUrl))?.thumbnailUrl ?? posterUrl;
  const skipped = sources.filter((candidate) => state.failedUrls.includes(candidate.playUrl) && candidate !== source);

  return (
    <div className={styles.player}>
      <div className={styles.frame}>
        {allFailed ? (
          <div className={styles.message} role='alert'>
            {sources.length === 1 ? t('source_failed') : t('all_sources_failed', { number: sources.length })}
          </div>
        ) : source.kind === 'file' ? (
          <FilePlayer key={source.playUrl} url={source.playUrl} posterUrl={poster} onAvailable={() => markAvailable(source)} onError={() => markFailed(source)} />
        ) : (
          <iframe
            key={source.playUrl}
            className={styles.media}
            src={source.playUrl}
            title={`${title} (${source.label})`}
            allow={EMBED_ALLOW}
            allowFullScreen
            sandbox={EMBED_SANDBOX}
            // YouTube refuses to play an embed that sends no referrer, and PeerTube's player then fails to load
            // its preview image ("Invalid width to find appropriate image"). Both get the origin only.
            referrerPolicy={source.kind === 'youtube' || source.kind === 'peertube' ? 'origin' : 'no-referrer'}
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
          getStatus={(index) => getSourceStatus(state, sources, index)}
          onSelect={selectSource}
          onUnavailable={markFailed}
          onAvailable={markAvailable}
        />,
      )}
    </div>
  );
};
