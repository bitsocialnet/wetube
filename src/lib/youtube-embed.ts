// The YouTube embed's postMessage protocol, without loading YouTube's iframe_api script. With
// enablejsapi=1 the embed answers a parent that sends a "listening" message, and then reports the
// player's state: "onStateChange" events, "infoDelivery" updates carrying playerState and currentTime,
// and "onError" when the video is removed, private or not embeddable.

const ENDED = 0;
const PLAYING = 1;
const PAUSED = 2;

/** The embed URL with its JavaScript API on, answering only the page's own origin. */
export const withYouTubeJsApi = (url: string, origin: string) => {
  const parsed = new URL(url);
  parsed.searchParams.set('enablejsapi', '1');
  parsed.searchParams.set('origin', origin);
  return parsed.toString();
};

/** The messages a parent sends (and repeats until the player answers) to receive the player's events. */
export const youTubeListeningMessages = (id: string) => [
  JSON.stringify({ event: 'listening', id, channel: 'widget' }),
  JSON.stringify({ event: 'command', func: 'addEventListener', args: ['onError'], id, channel: 'widget' }),
];

export interface YouTubeUpdate {
  /** The player gave up on the video (removed, private, embedding turned off, unplayable). */
  failed?: boolean;
  state?: 'playing' | 'paused' | 'ended';
  currentTime?: number;
  duration?: number;
}

const readState = (state: unknown): YouTubeUpdate['state'] => (state === PLAYING ? 'playing' : state === PAUSED ? 'paused' : state === ENDED ? 'ended' : undefined);
const readSeconds = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined);

/** What a message from a YouTube embed says about its player, or undefined for any other message. */
export const readYouTubeMessage = (data: unknown): YouTubeUpdate | undefined => {
  let message: unknown = data;
  if (typeof data === 'string') {
    try {
      message = JSON.parse(data);
    } catch {
      return undefined;
    }
  }
  if (typeof message !== 'object' || message === null) return undefined;
  const { event, info } = message as { event?: unknown; info?: unknown };
  if (event === 'onError') return { failed: true };
  if (event === 'onStateChange') return { state: readState(info) };
  if (event === 'infoDelivery' || event === 'initialDelivery') {
    const { playerState, currentTime, duration } = (info ?? {}) as Record<string, unknown>;
    return { state: readState(playerState), currentTime: readSeconds(currentTime), duration: readSeconds(duration) || undefined };
  }
  return typeof event === 'string' ? {} : undefined;
};
