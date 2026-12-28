import { createLocalStore } from './local-store';
import { getPreferences } from './preferences';

// The videos opened in this browser, newest first, with where each one stopped. Nothing leaves the device.
export interface WatchedVideo {
  cid: string;
  channelAddress: string;
  watchedAt: number;
  /** Seconds into the video, and its length, once the player has reported them. */
  position?: number;
  duration?: number;
}

const MAX_ENTRIES = 500;
// As on YouTube: a video barely started or almost finished opens from the beginning.
const RESUME_AFTER_SECONDS = 10;
const FINISHED_FRACTION = 0.95;

const isWatchedVideo = (value: unknown): value is WatchedVideo =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as WatchedVideo).cid === 'string' &&
  typeof (value as WatchedVideo).channelAddress === 'string' &&
  typeof (value as WatchedVideo).watchedAt === 'number';

const store = createLocalStore<WatchedVideo[]>('wetube:history', (stored) => (Array.isArray(stored) ? stored.filter(isWatchedVideo) : []));

export const getHistory = store.get;
export const subscribeHistory = store.subscribe;
export const clearHistory = () => store.set([]);
export const removeFromHistory = (cid: string) => store.set(store.get().filter((entry) => entry.cid !== cid));

let watched: { videos: WatchedVideo[]; byCid: Map<string, WatchedVideo> } | undefined;

export const getWatchedVideo = (cid: string) => {
  const videos = store.get();
  if (watched?.videos !== videos) watched = { videos, byCid: new Map(videos.map((video) => [video.cid, video])) };
  return watched.byCid.get(cid);
};

/** Puts a video at the top of the history, keeping the position it had. */
export const recordWatch = (video: Pick<WatchedVideo, 'cid' | 'channelAddress'>, now = Date.now()) => {
  if (!getPreferences().keepHistory) return;
  store.set([{ ...getWatchedVideo(video.cid), ...video, watchedAt: now }, ...store.get().filter((entry) => entry.cid !== video.cid)].slice(0, MAX_ENTRIES));
};

/** Remembers how far a video in the history has played, unless the viewer paused the history. */
export const recordPosition = (cid: string, position: number, duration: number) => {
  if (!getPreferences().keepHistory || !getWatchedVideo(cid) || !Number.isFinite(position) || !Number.isFinite(duration) || duration <= 0) return;
  store.set(store.get().map((entry) => (entry.cid === cid ? { ...entry, position: Math.floor(position), duration: Math.round(duration) } : entry)));
};

/** Where a video should start: the second it stopped at, or 0. */
export const getResumePosition = (entry: Pick<WatchedVideo, 'position' | 'duration'> | undefined) => {
  if (!entry?.position || !entry.duration || entry.position < RESUME_AFTER_SECONDS) return 0;
  return entry.position / entry.duration < FINISHED_FRACTION ? entry.position : 0;
};

/** How much of a video has played, from 0 to 1, for the bar on its card. */
export const getWatchedFraction = (entry: Pick<WatchedVideo, 'position' | 'duration'> | undefined) => {
  if (!entry?.position || !entry.duration) return 0;
  const fraction = entry.position / entry.duration;
  return fraction >= FINISHED_FRACTION ? 1 : fraction;
};
