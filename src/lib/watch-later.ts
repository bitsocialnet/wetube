import { createLocalStore } from './local-store';

// Videos saved to watch later, kept in this browser until accounts can sync them. Newest first.
export interface SavedVideo {
  cid: string;
  channelAddress: string;
  savedAt: number;
}

const isSavedVideo = (value: unknown): value is SavedVideo =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as SavedVideo).cid === 'string' &&
  typeof (value as SavedVideo).channelAddress === 'string' &&
  typeof (value as SavedVideo).savedAt === 'number';

const store = createLocalStore<SavedVideo[]>('wetube:watch-later', (stored) => (Array.isArray(stored) ? stored.filter(isSavedVideo) : []));

// Every card asks whether its video is saved, so keep the CIDs of the current list as a set.
let saved: { videos: SavedVideo[]; cids: Set<string> } | undefined;

export const getWatchLater = store.get;
export const subscribeWatchLater = store.subscribe;

export const isSaved = (cid: string) => {
  const videos = store.get();
  if (saved?.videos !== videos) saved = { videos, cids: new Set(videos.map((video) => video.cid)) };
  return saved.cids.has(cid);
};

export const toggleWatchLater = (video: Omit<SavedVideo, 'savedAt'>, now = Date.now()) => {
  const videos = store.get();
  store.set(isSaved(video.cid) ? videos.filter((entry) => entry.cid !== video.cid) : [{ ...video, savedAt: now }, ...videos]);
};
