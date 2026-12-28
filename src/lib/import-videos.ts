import { parseCsv } from './csv';
import { isValidPostLink, type VideoDraft } from './publish-video';
import { parseVideoSource } from './video-sources';

/** A video found somewhere else, to publish on a WeTube channel. */
export interface FoundVideo {
  title: string;
  link: string;
  description: string;
  nsfw: boolean;
  /** Seconds, or undefined when the source does not say. */
  publishedAt?: number;
  /** Where to read the whole description, when the list came with a shortened one. */
  detailsUrl?: string;
}

/** A found video with every other place it was found at. */
export interface ImportItem extends FoundVideo {
  mirrors: string[];
}

const YOUTUBE_ID = /^[\w-]{11}$/;
const toSeconds = (date: string | undefined) => {
  const time = Date.parse(date ?? '');
  return Number.isNaN(time) ? undefined : Math.floor(time / 1_000);
};

/**
 * The public videos in the videos.csv of a creator's own Google Takeout. Returns undefined when the file is not
 * one of these, or when it comes from an account in another language: Google translates the column names, and a
 * guess at which one is the privacy column could publish private videos.
 */
export const parseTakeoutVideos = (text: string): FoundVideo[] | undefined => {
  const [header, ...rows] = parseCsv(text);
  if (!header || rows.length === 0) return undefined;
  const id = header.findIndex((_, column) => rows.every((row) => YOUTUBE_ID.test(row[column]?.trim() ?? '')));
  const find = (...names: RegExp[]) => header.findIndex((name) => names.some((pattern) => pattern.test(name)));
  const title = find(/video title \(original\)$/i, /^title$/i, /^video title$/i);
  const privacy = find(/privacy/i);
  if (id === -1 || title === -1 || privacy === -1) return undefined;
  const description = find(/description \(original\)$/i, /^description$/i, /^video description$/i);
  const published = find(/publish/i);
  const created = find(/create/i);
  return rows.flatMap((row) => {
    // Unlisted and private videos were not meant for a public channel.
    if (!/^public$/i.test(row[privacy]?.trim() ?? '')) return [];
    return [
      {
        title: row[title]?.trim() ?? '',
        link: `https://www.youtube.com/watch?v=${row[id].trim()}`,
        description: (row[description] ?? '').replace(/\\n/g, '\n').trim(),
        nsfw: false,
        publishedAt: toSeconds(row[published]) ?? toSeconds(row[created]),
      },
    ];
  });
};

/** The API address that lists a PeerTube channel's or account's videos, from the address of its page. */
export const getPeerTubeVideosApi = (value: string): string | undefined => {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return undefined;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return undefined;
  const match = url.pathname.match(/^\/(c|a|video-channels|accounts)\/([\w.-]+(?:@[\w.-]+)?)(?:\/|$)/);
  if (!match) return undefined;
  const collection = match[1] === 'c' || match[1] === 'video-channels' ? 'video-channels' : 'accounts';
  return `${url.origin}/api/v1/${collection}/${encodeURIComponent(match[2])}/videos`;
};

interface PeerTubeVideo {
  uuid: string;
  name: string;
  url?: string;
  nsfw?: boolean;
  description?: string | null;
  truncatedDescription?: string | null;
  publishedAt?: string;
  originallyPublishedAt?: string | null;
}

const PAGE_SIZE = 100;
const MAX_VIDEOS = 5_000;

/** Every public video of a PeerTube channel, asked from its own server. */
export const fetchPeerTubeVideos = async (api: string, signal?: AbortSignal): Promise<FoundVideo[]> => {
  const { origin } = new URL(api);
  const videos: PeerTubeVideo[] = [];
  for (let total = Infinity; videos.length < Math.min(total, MAX_VIDEOS);) {
    const params = new URLSearchParams({ start: String(videos.length), count: String(PAGE_SIZE), sort: '-publishedAt', nsfw: 'both' });
    const response = await fetch(`${api}?${params}`, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const page = (await response.json()) as { total: number; data: PeerTubeVideo[] };
    if (!Array.isArray(page.data) || page.data.length === 0) break;
    total = page.total;
    videos.push(...page.data);
  }
  return videos.flatMap((video) => {
    // A channel followed from another server links to its home there, unless channels would refuse that address.
    const link = video.url && isValidPostLink(video.url) && parseVideoSource(video.url)?.kind === 'peertube' ? video.url : `${origin}/videos/watch/${video.uuid}`;
    if (!video.name || !parseVideoSource(link)) return [];
    return [
      {
        title: video.name,
        link,
        description: (video.truncatedDescription ?? video.description ?? '').trim(),
        nsfw: Boolean(video.nsfw),
        publishedAt: toSeconds(video.originallyPublishedAt ?? undefined) ?? toSeconds(video.publishedAt),
        detailsUrl: `${origin}/api/v1/videos/${video.uuid}`,
      },
    ];
  });
};

/** The whole description of a found video; the short one when its server does not answer. */
export const fetchFullDescription = async ({ detailsUrl, description }: FoundVideo): Promise<string> => {
  if (!detailsUrl || !description.endsWith('...')) return description;
  try {
    const response = await fetch(detailsUrl, { credentials: 'omit', referrerPolicy: 'no-referrer' });
    const details = (await response.json()) as { description?: string | null };
    return details.description?.trim() || description;
  } catch {
    return description;
  }
};

// The same video often differs in punctuation, case or spacing between two sites. Numbers stay apart: "Part 1.1" is not "Part 11".
const isDigit = (char: string | undefined) => /^\p{N}$/u.test(char ?? '');
const titleKey = (title: string) =>
  title.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, (gap, offset: number, whole) => (isDigit(whole[offset - 1]) && isDigit(whole[offset + gap.length]) ? '.' : ''));

/** The videos of one list by title, without titles that several of its videos share ("Q&A"). */
const byUniqueTitle = <T extends FoundVideo>(videos: T[]) => {
  const found = new Map<string, T | undefined>();
  for (const video of videos) {
    const key = titleKey(video.title);
    if (key) found.set(key, found.has(key) ? undefined : video);
  }
  return found;
};

/**
 * One item per video, oldest first, so publishing them in order leaves the newest on top. Videos of two lists
 * with the same title are the same video: the first list has the link and the later ones become its mirrors. A
 * title that is not unique says nothing, and a missing mirror is better than one that plays another video.
 */
export const mergeFoundVideos = (lists: FoundVideo[][]): ImportItem[] => {
  let items: ImportItem[] = [];
  for (const videos of lists) {
    const earlier = byUniqueTitle(items);
    const unique = byUniqueTitle(videos);
    const added: ImportItem[] = [];
    for (const video of videos) {
      const key = titleKey(video.title);
      const match = unique.get(key) && earlier.get(key);
      if (match) {
        match.mirrors.push(video.link);
        // A YouTube export does not say which videos are for adults.
        match.nsfw ||= video.nsfw;
      } else added.push({ ...video, mirrors: [] });
    }
    items = [...items, ...added];
  }
  return items.sort((a, b) => (a.publishedAt ?? 0) - (b.publishedAt ?? 0));
};

/** Every address of a video. */
export const getItemLinks = ({ link, mirrors }: ImportItem) => [link, ...mirrors];

export type ImportOutcome = { state: 'waiting' | 'publishing' | 'done' } | { state: 'failed'; reason: string };

/**
 * What became of a video, by any of its addresses: loading another list can turn the link it was published with
 * into a mirror, and it must not be published again.
 */
export const getImportOutcome = (outcomes: Readonly<Record<string, ImportOutcome>>, item: ImportItem): ImportOutcome | undefined => {
  const found = getItemLinks(item).flatMap((link) => outcomes[link] ?? []);
  return found.find(({ state }) => state === 'done') ?? found[0];
};

export const toImportDraft = (item: ImportItem, description: string): VideoDraft => ({
  title: item.title,
  link: item.link,
  description,
  mirrors: item.mirrors,
  nsfw: item.nsfw,
});
