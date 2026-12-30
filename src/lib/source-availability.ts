import { readPeerTubeVideo, type PeerTubeVideo } from './peertube';

// Statuses with which oEmbed endpoints and the PeerTube API say a video is gone, private or not embeddable.
const UNAVAILABLE_STATUSES = new Set([401, 403, 404, 410]);
const ANSWER_TIMEOUT_MS = 8_000;

/**
 * 'unreachable' is no answer at all: the host is down, blocked on this network, or slower than eight seconds.
 * 'unclear' is an answer that says nothing about the video: a rate limit or a server error.
 */
export type HostAnswer = 'available' | 'unavailable' | 'unreachable' | 'unclear';

export interface HostReply {
  answer: HostAnswer;
  /** What a PeerTube server lists for WeTube's own player. */
  peerTube?: PeerTubeVideo;
}

/**
 * Asks a source's host whether the video still exists. Embeds show their own error page inside the iframe
 * without telling the page, so this is how a removed embed is noticed.
 */
export const askHost = async (availabilityUrl: string): Promise<HostReply> => {
  try {
    const response = await fetch(availabilityUrl, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(ANSWER_TIMEOUT_MS) });
    if (UNAVAILABLE_STATUSES.has(response.status)) return { answer: 'unavailable' };
    if (!response.ok) return { answer: 'unclear' };
    // Only PeerTube's answer is read; an oEmbed one has nothing to play.
    const peerTube = readPeerTubeVideo(await response.json().catch(() => undefined), availabilityUrl);
    return { answer: 'available', peerTube };
  } catch {
    return { answer: 'unreachable' };
  }
};
