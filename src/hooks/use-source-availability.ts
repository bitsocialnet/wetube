import { useCallback, useSyncExternalStore } from 'react';
import type { VideoSource } from '../lib/video-sources';
import type { SourceAvailabilityStore } from '../stores/source-availability-store';

/**
 * What the source's host says about the video, asked for as long as a component shows the source. The store asks
 * once per address: a post's updates make new source objects, which must not start the question over.
 */
export const useSourceAvailability = (store: SourceAvailabilityStore, source: VideoSource | undefined) => {
  const url = source?.availabilityUrl;
  const subscribe = useCallback(
    (onChange: () => void) => {
      const unsubscribe = store.subscribe(onChange);
      if (url) void store.getState().ask(url);
      return unsubscribe;
    },
    [store, url],
  );
  const getAnswer = () => (url ? store.getState().answers[url] : undefined);
  return useSyncExternalStore(subscribe, getAnswer, getAnswer);
};
