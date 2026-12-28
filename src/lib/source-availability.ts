// Statuses with which oEmbed endpoints and the PeerTube API say a video is gone, private or not embeddable.
const UNAVAILABLE_STATUSES = new Set([401, 403, 404, 410]);
const ANSWER_TIMEOUT_MS = 8_000;

/** 'unreachable' is no answer at all: the host is down, blocked on this network, or slower than eight seconds. */
export type HostAnswer = 'available' | 'unavailable' | 'unreachable';

/**
 * Asks a source's host whether the video still exists. Embeds show their own error page inside the iframe
 * without telling the page, so this is how a removed embed is noticed. A rate limit or a server error says
 * nothing about the video, so it is no answer.
 */
export const askHost = async (availabilityUrl: string): Promise<HostAnswer | undefined> => {
  try {
    const { ok, status } = await fetch(availabilityUrl, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(ANSWER_TIMEOUT_MS) });
    if (UNAVAILABLE_STATUSES.has(status)) return 'unavailable';
    return ok ? 'available' : undefined;
  } catch {
    return 'unreachable';
  }
};
