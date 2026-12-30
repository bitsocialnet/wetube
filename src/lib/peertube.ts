/** What a PeerTube server's API says about playing a video. */
export interface PeerTubeVideo {
  /** Addresses of the video in the order to try them: the stream, which adapts to the connection, then whole files. */
  playUrls: string[];
  posterUrl?: string;
  /** Where the server counts views. */
  viewsUrl: string;
}

interface PeerTubeFile {
  fileUrl?: unknown;
  resolution?: { id?: unknown };
  hasAudio?: unknown;
  hasVideo?: unknown;
}

const MAX_FILE_HEIGHT = 1080;

const toHttpsUrl = (value: unknown, base: string): string | undefined => {
  if (typeof value !== 'string' || !value) return undefined;
  try {
    const url = new URL(value, base);
    return url.protocol === 'https:' ? url.href : undefined;
  } catch {
    return undefined;
  }
};

const toList = <T>(value: unknown): T[] => (Array.isArray(value) ? value.filter((item) => item && typeof item === 'object') : []);
const getHeight = ({ resolution }: PeerTubeFile) => (typeof resolution?.id === 'number' ? resolution.id : 0);

// A video element cannot switch quality, so it gets the best file up to 1080p, and the smallest in case that one stalls.
const getFileUrls = (files: PeerTubeFile[], base: string): string[] => {
  // Newer servers can keep the sound in a file of its own. Without it, the others would play silently.
  const hasSeparateSound = files.some(({ hasAudio, hasVideo }) => hasAudio === true && hasVideo === false);
  const playable = files
    .filter((file) => getHeight(file) > 0 && file.hasVideo !== false && !(hasSeparateSound && file.hasAudio === false))
    .toSorted((a, b) => getHeight(b) - getHeight(a));
  const smallest = playable.at(-1);
  const best = playable.find((file) => getHeight(file) <= MAX_FILE_HEIGHT) ?? smallest;
  return [best, smallest].flatMap((file) => toHttpsUrl(file?.fileUrl, base) ?? []);
};

/**
 * Reads the answer of `/api/v1/videos/{id}`. Undefined when it lists nothing WeTube's own player can show, and for a
 * live stream, whose server's player also handles what comes before and after it.
 */
export const readPeerTubeVideo = (body: unknown, apiUrl: string): PeerTubeVideo | undefined => {
  if (!body || typeof body !== 'object') return undefined;
  const { uuid, isLive, files, streamingPlaylists, thumbnails, previewPath } = body as Record<string, unknown>;
  if (typeof uuid !== 'string' || isLive === true) return undefined;
  const streamUrls = toList<{ playlistUrl?: unknown }>(streamingPlaylists).flatMap(({ playlistUrl }) => toHttpsUrl(playlistUrl, apiUrl) ?? []);
  const playUrls = [...new Set([...streamUrls.slice(0, 1), ...getFileUrls(toList(files), apiUrl)])];
  if (playUrls.length === 0) return undefined;
  const [widest] = toList<{ fileUrl?: unknown; width: number; height: number }>(thumbnails)
    .filter(({ width, height }) => width > height)
    .toSorted((a, b) => b.width - a.width);
  return {
    playUrls,
    posterUrl: toHttpsUrl(widest?.fileUrl ?? previewPath, apiUrl),
    viewsUrl: new URL(`/api/v1/videos/${encodeURIComponent(uuid)}/views`, apiUrl).href,
  };
};

const REPORT_INTERVAL_MS = 5_000;
const FASTEST_PLAYBACK = 2;

/**
 * Tells the server how far the viewer is, as its own player does, so the video's view count there keeps working. Call
 * the result on every playback update. The server counts a view after some seconds watched, which a jump is not.
 */
export const createViewReporter = (viewsUrl: string) => {
  let last: { time: number; at: number } | undefined;
  return (time: number, now = Date.now()) => {
    if (last && now - last.at < REPORT_INTERVAL_MS) return;
    const watched = last ? time - last.time : -1;
    const jumped = !last || watched < 0 || watched * 1_000 > (now - last.at) * FASTEST_PLAYBACK + 1_000;
    last = { time, at: now };
    // Form data needs no permission request before it, unlike JSON.
    const body = new URLSearchParams({ currentTime: String(Math.floor(time)), ...(jumped && { viewEvent: 'seek' }) });
    fetch(viewsUrl, { method: 'POST', body, credentials: 'omit', referrerPolicy: 'no-referrer' }).catch(() => {
      // Counting views is up to the server; the video plays without it.
    });
  };
};
