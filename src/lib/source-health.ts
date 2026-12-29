import { askHost } from './source-availability';
import type { VideoSource } from './video-sources';

/** 'gone': the host says the video was removed or made private. 'unknown': the host has no way to ask, or did not say. */
export type SourceHealth = 'works' | 'gone' | 'no-answer' | 'unknown';

// As long as the player waits for a file (file-player.tsx).
const FILE_TIMEOUT_MS = 10_000;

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

/** Whether a source still has its video, found out the way the player does. */
export const checkSource = async (source: VideoSource): Promise<SourceHealth> => {
  if (source.kind === 'file') {
    for (const url of [source.playUrl, ...(source.alternativeUrls ?? [])]) if (await opensFile(url)) return 'works';
    return 'no-answer';
  }
  const answer = source.availabilityUrl && (await askHost(source.availabilityUrl));
  if (answer === 'available') return 'works';
  if (answer === 'unavailable') return 'gone';
  return answer === 'unreachable' ? 'no-answer' : 'unknown';
};

export interface VideoHealth {
  gone: VideoSource[];
  noAnswer: VideoSource[];
  /** The sources that work, or that nothing speaks against. */
  left: VideoSource[];
}

/** What is wrong with a video's sources, or undefined when none is known to be dead and there is more than one. */
export const getVideoProblem = (sources: VideoSource[], answers: Readonly<Record<string, SourceHealth>>): VideoHealth | undefined => {
  const withHealth = (health: SourceHealth) => sources.filter(({ playUrl }) => answers[playUrl] === health);
  const gone = withHealth('gone');
  const noAnswer = withHealth('no-answer');
  const left = sources.filter((source) => !gone.includes(source) && !noAnswer.includes(source));
  return left.length < sources.length || left.length < 2 ? { gone, noAnswer, left } : undefined;
};

/** Sorts the most urgent first: nothing left to play, then a dead source, then a single one. */
export const getUrgency = ({ gone, noAnswer, left }: VideoHealth) => (left.length === 0 ? 0 : gone.length + noAnswer.length > 0 ? 1 : 2);
