import type Hls from 'hls.js';

const loadHls = () => import('hls.js');

const isStreamUrl = (url: string) => new URL(url).pathname.endsWith('.m3u8');

// Safari plays streams by itself, with AirPlay. Chrome claims to and then fails on PeerTube's, so it is not asked.
const playsStreams = () => 'ManagedMediaSource' in window || !('MediaSource' in window);

/** Whether this address needs the streaming library. A media element opens every other one by itself. */
export const needsStreamPlayer = (url: string) => isStreamUrl(url) && !playsStreams();

/** Starts the library's download early, while the host is still being asked for the stream's address. */
export const preloadStreamPlayer = () => {
  if (!playsStreams()) void loadHls().catch(() => {});
};

const RECOVERY_INTERVAL_MS = 10_000;
// The library would load 60 MB ahead, however little of it is watched. Many of these servers are run by volunteers.
const BUFFER_SECONDS = 60;
// Before the viewer plays: the first part only, for the picture, the length and a quick start.
const IDLE_BUFFER_SECONDS = 1;

interface StreamOptions {
  /** The second to load first. */
  start: number;
  onFailed: () => void;
}

/** Plays a stream in the element until the returned function is called. The element's events describe the playback. */
export const playStream = (media: HTMLVideoElement, url: string, { start, onFailed }: StreamOptions): (() => void) => {
  let hls: Hls | undefined;
  let stopped = false;
  let recoveredAt = -Infinity;
  const onPlay = () => {
    if (hls) hls.config.maxBufferLength = BUFFER_SECONDS;
  };
  loadHls().then(
    ({ default: Player }) => {
      if (stopped) return;
      hls = new Player({
        startPosition: start > 0 ? start : -1,
        capLevelToPlayerSize: true,
        maxBufferLength: media.paused ? IDLE_BUFFER_SECONDS : BUFFER_SECONDS,
        maxBufferSize: 0,
      });
      media.addEventListener('play', onPlay);
      hls.on(Player.Events.ERROR, (_event, { fatal, type }) => {
        if (!fatal) return;
        // The library's advice for a decoding error: open the stream again, unless that has just been tried.
        if (type !== Player.ErrorTypes.MEDIA_ERROR || performance.now() - recoveredAt < RECOVERY_INTERVAL_MS) return onFailed();
        recoveredAt = performance.now();
        hls?.recoverMediaError();
      });
      hls.loadSource(url);
      hls.attachMedia(media);
    },
    () => {
      if (!stopped) onFailed();
    },
  );
  return () => {
    stopped = true;
    media.removeEventListener('play', onPlay);
    hls?.destroy();
  };
};
