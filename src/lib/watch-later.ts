// Videos saved to watch later, kept in this browser until accounts can sync them. Newest first.
export interface SavedVideo {
  cid: string;
  channelAddress: string;
  savedAt: number;
}

const STORAGE_KEY = 'wetube:watch-later';
const listeners = new Set<() => void>();
let cache: { videos: SavedVideo[]; cids: Set<string> } | undefined;
let memoryOnly = false;

const isSavedVideo = (value: unknown): value is SavedVideo =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as SavedVideo).cid === 'string' &&
  typeof (value as SavedVideo).channelAddress === 'string' &&
  typeof (value as SavedVideo).savedAt === 'number';

const read = (): SavedVideo[] => {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isSavedVideo) : [];
  } catch {
    return [];
  }
};

const snapshot = (videos: SavedVideo[]) => ({ videos, cids: new Set(videos.map((video) => video.cid)) });
const current = () => (cache ??= snapshot(read()));

export const getWatchLater = (): SavedVideo[] => current().videos;
export const isSaved = (cid: string) => current().cids.has(cid);

const write = (videos: SavedVideo[]) => {
  cache = snapshot(videos);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(videos));
    memoryOnly = false;
  } catch {
    memoryOnly = true;
  }
  for (const listener of listeners) listener();
};

export const toggleWatchLater = (video: Omit<SavedVideo, 'savedAt'>, now = Date.now()) => {
  const videos = getWatchLater();
  write(isSaved(video.cid) ? videos.filter((saved) => saved.cid !== video.cid) : [{ ...video, savedAt: now }, ...videos]);
};

// A grid of cards shares one storage listener. A null key means another tab cleared storage.
const onStorage = (event: StorageEvent) => {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  cache = snapshot(read());
  memoryOnly = false;
  for (const listener of listeners) listener();
};

export const subscribeWatchLater = (listener: () => void) => {
  if (listeners.size === 0) window.addEventListener('storage', onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener('storage', onStorage);
      // Another tab can change storage while no video cards are mounted.
      if (!memoryOnly) cache = undefined;
    }
  };
};
