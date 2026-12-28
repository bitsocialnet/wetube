import { useEffect, useEffectEvent, type RefObject } from 'react';
import { readYouTubeMessage, youTubeListeningMessages, type YouTubeUpdate } from '../lib/youtube-embed';

// The embed only answers once its player script runs, so "listening" is repeated until it does.
const LISTEN_INTERVAL_MS = 250;
const LISTEN_ATTEMPTS = 40;

/**
 * Calls onUpdate with everything the YouTube embed in `frameRef` (loaded with enablejsapi=1) reports about
 * its player. `enabled` should turn on when the frame has loaded.
 */
export const useYouTubeUpdates = (frameRef: RefObject<HTMLIFrameElement | null>, enabled: boolean, onUpdate: (update: YouTubeUpdate) => void) => {
  const report = useEffectEvent(onUpdate);
  useEffect(() => {
    const frame = frameRef.current;
    if (!enabled || !frame?.src) return;
    const targetOrigin = new URL(frame.src).origin;
    const messages = youTubeListeningMessages(`wetube-${Math.random().toString(36).slice(2)}`);
    let attempts = 0;
    const listen = () => {
      for (const message of messages) frame.contentWindow?.postMessage(message, targetOrigin);
    };
    const interval = window.setInterval(() => {
      attempts += 1;
      if (attempts >= LISTEN_ATTEMPTS) window.clearInterval(interval);
      else listen();
    }, LISTEN_INTERVAL_MS);
    listen();

    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow || event.origin !== targetOrigin) return;
      const update = readYouTubeMessage(event.data);
      if (!update) return;
      // Any answer means the player has registered this page; it keeps sending updates on its own.
      window.clearInterval(interval);
      report(update);
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('message', onMessage);
    };
  }, [enabled, frameRef]);
};
