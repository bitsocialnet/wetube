import { useEffect, useEffectEvent } from 'react';
import type { VideoSource } from '../lib/video-sources';

// Statuses with which oEmbed endpoints and the PeerTube API say a video is gone, private or not embeddable.
const UNAVAILABLE_STATUSES = new Set([401, 403, 404, 410]);
const ANSWER_TIMEOUT_MS = 8_000;

export interface SourceAvailabilityCallbacks {
  onUnavailable: (source: VideoSource) => void;
  /** Runs only when the host confirms the video. */
  onAvailable?: (source: VideoSource) => void;
  /** The host did not answer at all: it is down, blocked on this network, or slower than eight seconds. */
  onUnreachable?: (source: VideoSource) => void;
}

/**
 * Asks the source's host whether the video still exists. Embeds show their own error page inside the iframe
 * without telling the page, so this is how a removed embed is skipped. A rate limit or server error says
 * nothing about the video, so it runs no callback. The question is asked once per address: a post's updates
 * make new source objects, and starting over for each would throw away an answer on its way.
 */
export const useSourceAvailability = (source: VideoSource | undefined, { onUnavailable, onAvailable, onUnreachable }: SourceAvailabilityCallbacks) => {
  const url = source?.availabilityUrl;
  const onAnswer = useEffectEvent((response: Response) => {
    if (!source) return;
    if (UNAVAILABLE_STATUSES.has(response.status)) onUnavailable(source);
    else if (response.ok) onAvailable?.(source);
  });
  const onSilence = useEffectEvent(() => source && onUnreachable?.(source));
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort('timeout'), ANSWER_TIMEOUT_MS);
    fetch(url, { signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then((response) => {
        if (!controller.signal.aborted) onAnswer(response);
      })
      .catch(() => {
        if (controller.signal.reason !== 'unmounted') onSilence();
      })
      .finally(() => window.clearTimeout(timeout));
    return () => {
      window.clearTimeout(timeout);
      controller.abort('unmounted');
    };
  }, [url]);
};
