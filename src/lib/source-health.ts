import { askHost } from './source-availability';
import type { VideoComment, VideoSource } from './video-sources';

/** 'gone': the host says the video was removed or made private. 'unknown': the host has no way to ask, or did not say. */
export type SourceHealth = 'works' | 'gone' | 'no-answer' | 'unknown';

// Longer than the player waits: nobody is watching, and a slow host must not be reported as a dead one.
const FILE_TIMEOUT_MS = 30_000;

// Loads only the start of the file. A media element, unlike fetch, may read from a host that does not allow other sites.
const opensFile = (url: string) =>
  new Promise<boolean>((resolve) => {
    const media = document.createElement('video');
    const settle = (opens: boolean) => {
      window.clearTimeout(timer);
      media.onloadedmetadata = media.onerror = null;
      // Without an address the element stops downloading.
      media.removeAttribute('src');
      media.load();
      resolve(opens);
    };
    const timer = window.setTimeout(() => settle(false), FILE_TIMEOUT_MS);
    media.onloadedmetadata = () => settle(true);
    media.onerror = () => settle(false);
    media.preload = 'metadata';
    media.muted = true;
    media.src = url;
  });

// Chrome opens Ogg files for their sound alone, so their video codec is named.
const FILE_TYPES: Record<string, string> = { m4v: 'video/mp4', mov: 'video/quicktime', mp4: 'video/mp4', ogv: 'video/ogg; codecs="theora"', webm: 'video/webm' };

// An address without a file extension, like most on IPFS, says nothing about the format.
const mayPlayHere = (url: string) => {
  const extension = /\.(\w+)$/.exec(new URL(url).pathname)?.[1].toLowerCase();
  return !extension || document.createElement('video').canPlayType(FILE_TYPES[extension] ?? '') !== '';
};

/** Whether a source still has its video, found out the way the player does. */
export const checkSource = async (source: VideoSource): Promise<SourceHealth> => {
  if (source.kind === 'file') {
    for (const url of [source.playUrl, ...(source.alternativeUrls ?? [])]) if (await opensFile(url)) return 'works';
    // Another browser may play a file that this one can't, so its failure says nothing about the host.
    return mayPlayHere(source.playUrl) ? 'no-answer' : 'unknown';
  }
  const answer = source.availabilityUrl && (await askHost(source.availabilityUrl)).answer;
  if (answer === 'available') return 'works';
  if (answer === 'unavailable') return 'gone';
  return answer === 'unreachable' ? 'no-answer' : 'unknown';
};

interface OwnEdit {
  commentCid?: string;
  timestamp?: number;
  content?: string;
  nsfw?: boolean;
  deleted?: boolean;
  commentModeration?: { removed?: boolean };
}

/** The posts with the account's own changes, which a channel's list shows only after its next update. */
export const withOwnEdits = <T extends VideoComment>(posts: T[], edits: OwnEdit[]): T[] =>
  posts.map((post) => {
    const listed = (post.edit as { timestamp?: number } | undefined)?.timestamp ?? 0;
    return edits
      .filter(({ commentCid, timestamp = 0 }) => commentCid === post.cid && timestamp > listed)
      .toSorted((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0))
      .reduce((current, { content, nsfw, deleted, commentModeration }) => {
        const changes = Object.entries({ content, nsfw, deleted, removed: commentModeration?.removed }).filter(([, value]) => value !== undefined);
        return { ...current, ...Object.fromEntries(changes) };
      }, post);
  });

export interface VideoHealth {
  gone: VideoSource[];
  noAnswer: VideoSource[];
  /** The sources that work, or that nothing speaks against. */
  left: VideoSource[];
}

/**
 * What the owner should fix in a video's sources, or undefined when there is nothing: more than one is left, and no
 * mirror is dead. A dead post link doesn't count while others play, because a link can't change after publishing.
 */
export const getVideoProblem = (sources: VideoSource[], answers: Readonly<Record<string, SourceHealth>>, postLinkUrl?: string): VideoHealth | undefined => {
  const withHealth = (health: SourceHealth) => sources.filter(({ playUrl }) => answers[playUrl] === health);
  const gone = withHealth('gone');
  const noAnswer = withHealth('no-answer');
  const left = sources.filter((source) => !gone.includes(source) && !noAnswer.includes(source));
  const deadMirror = [...gone, ...noAnswer].some(({ playUrl }) => playUrl !== postLinkUrl);
  return deadMirror || left.length < 2 ? { gone, noAnswer, left } : undefined;
};

/** Sorts the most urgent first: nothing left to play, then a dead source, then a single one. */
export const getUrgency = ({ gone, noAnswer, left }: VideoHealth) => (left.length === 0 ? 0 : gone.length + noAnswer.length > 0 ? 1 : 2);
