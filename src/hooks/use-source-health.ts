import { useCallback, useSyncExternalStore } from 'react';
import type { VideoSource } from '../lib/video-sources';
import { sourceHealthStore } from '../stores/source-health-store';

const getAnswers = () => sourceHealthStore.getState().answers;

/** Checks the sources for as long as a component shows them, and returns what is known so far. Pass the same array between renders. */
export const useSourceHealth = (sources: VideoSource[]) => {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const unsubscribe = sourceHealthStore.subscribe(onChange);
      sourceHealthStore.getState().check(sources);
      return () => {
        unsubscribe();
        sourceHealthStore.getState().check([]);
      };
    },
    [sources],
  );
  return useSyncExternalStore(subscribe, getAnswers, getAnswers);
};
