import { useEffect, useMemo, useState, type RefObject } from 'react';
import { useStore } from 'zustand';
import { useSourceAvailability } from '../../hooks/use-source-availability';
import { createViewReporter } from '../../lib/peertube';
import type { VideoSource } from '../../lib/video-sources';
import type { SourceAvailabilityStore } from '../../stores/source-availability-store';
import { EmbedPlayer } from './embed-player';
import type { PlaybackPosition } from './file-playback';
import { FilePlayer } from './file-player';
import { getPlayUrls } from './player-state';
import { preloadStreamPlayer } from './stream';

interface SourcePlayerProps {
  source: VideoSource;
  title: string;
  posterUrl: string | undefined;
  /** Where the video is and whether it should be playing; outlives this player, so the next source continues from it. */
  playbackRef: RefObject<PlaybackPosition>;
  /** Another source can take over from this one. */
  hasAlternative: boolean;
  /** Where the host's own word on the video goes; the player acts on it. */
  availability: SourceAvailabilityStore;
  onAvailable: (source: VideoSource) => void;
  onFailed: (source: VideoSource) => void;
  onProgress: (time: number, duration: number) => void;
}

/**
 * Asks the source's host about the video and picks the player for it: WeTube's own for files and for what PeerTube
 * servers list, the host's embed for the rest. PeerTube's embed also stays as the last resort, for a video that
 * WeTube's player cannot show and that has no other source.
 */
export const SourcePlayer = ({ source, title, posterUrl, playbackRef, hasAlternative, availability, onAvailable, onFailed, onProgress }: SourcePlayerProps) => {
  const answer = useSourceAvailability(availability, source);
  const peerTube = useStore(availability, ({ peerTubeVideos }) => (source.availabilityUrl ? peerTubeVideos[source.availabilityUrl] : undefined));
  const [embeddedUrl, setEmbeddedUrl] = useState<string>();
  const reportView = useMemo(() => peerTube && createViewReporter(peerTube.viewsUrl), [peerTube]);
  const isPeerTube = source.kind === 'peertube';
  useEffect(() => {
    if (isPeerTube) preloadStreamPlayer();
  }, [isPeerTube]);

  const urls = embeddedUrl === source.playUrl ? undefined : getPlayUrls(source, answer, peerTube);
  if (!urls) {
    return (
      <EmbedPlayer
        key={source.playUrl}
        source={source}
        title={title}
        playbackRef={playbackRef}
        hasAlternative={hasAlternative}
        unreachable={answer === 'unreachable'}
        onFailed={onFailed}
        onProgress={onProgress}
      />
    );
  }
  return (
    <FilePlayer
      source={source}
      urls={urls}
      posterUrl={posterUrl ?? peerTube?.posterUrl}
      playbackRef={playbackRef}
      // A PeerTube video always has one more place to go: its server's embed.
      hasAlternative={hasAlternative || isPeerTube}
      onAvailable={onAvailable}
      onFailed={(failed) => (isPeerTube && !hasAlternative ? setEmbeddedUrl(failed.playUrl) : onFailed(failed))}
      onProgress={(time, duration) => {
        if (playbackRef.current.playing) reportView?.(time);
        onProgress(time, duration);
      }}
    />
  );
};
