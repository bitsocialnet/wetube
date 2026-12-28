export interface PlaybackPosition {
  time: number;
  playing: boolean;
}

// Players stop a fraction before the length they announced, and copies of one video differ by as much.
const END_TOLERANCE_SECONDS = 1;

export const isAtEnd = (time: number, duration: number) => duration > 0 && time + END_TOLERANCE_SECONDS >= duration;

type SeekableMedia = Pick<HTMLMediaElement, 'currentTime' | 'duration' | 'play'>;

export const restorePlayback = (media: SeekableMedia, position: PlaybackPosition, hasAlternative: boolean): 'too-short' | 'seeking' | 'ready' => {
  const duration = Number.isFinite(media.duration) ? media.duration : Infinity;
  if (hasAlternative && position.time > 0 && position.time >= duration) return 'too-short';
  const time = Math.min(position.time, duration);
  const seek = time !== media.currentTime;
  if (seek) media.currentTime = time;
  // Calling play at the end of the last available mirror would restart it at zero.
  if (position.playing && time < duration)
    void media.play().catch(() => {
      // Native controls remain usable if the browser denies a programmatic resume.
    });
  return seek ? 'seeking' : 'ready';
};

type PlaybackClock = EventTarget & Pick<HTMLMediaElement, 'currentTime' | 'paused' | 'ended'>;

const STALL_TIMEOUT_MS = 8_000;

// Some interrupted streams keep reporting "playing" with no error even after their buffer runs dry.
export const watchPlaybackProgress = (media: PlaybackClock, onStall: () => void) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let position = media.currentTime;
  let lastAdvance = performance.now();

  const recordProgress = () => {
    if (media.currentTime === position) return;
    position = media.currentTime;
    lastAdvance = performance.now();
  };
  const check = () => {
    timer = undefined;
    if (media.paused || media.ended) return;
    recordProgress();
    const remaining = STALL_TIMEOUT_MS - (performance.now() - lastAdvance);
    if (remaining > 0) timer = setTimeout(check, remaining);
    else onStall();
  };
  const start = () => {
    if (timer !== undefined || media.paused || media.ended) return;
    position = media.currentTime;
    lastAdvance = performance.now();
    timer = setTimeout(check, STALL_TIMEOUT_MS);
  };
  const stop = () => {
    clearTimeout(timer);
    timer = undefined;
  };

  media.addEventListener('play', start);
  media.addEventListener('pause', stop);
  media.addEventListener('ended', stop);
  media.addEventListener('timeupdate', recordProgress);
  start();
  return () => {
    stop();
    media.removeEventListener('play', start);
    media.removeEventListener('pause', stop);
    media.removeEventListener('ended', stop);
    media.removeEventListener('timeupdate', recordProgress);
  };
};
