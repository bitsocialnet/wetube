import { useCallback, useRef, useSyncExternalStore } from 'react';
import type { VideoSource } from '../lib/video-sources';
import { sourceHealthStore } from '../stores/source-health-store';

const getAnswers = () => sourceHealthStore.getState().answers;

/** Checks the sources for as long as a component shows them, each at most once, and returns what is known so far. Pass the same array between renders. */
export const useSourceHealth = (sources: VideoSource[]) => {
  // The list changes with every edit and page of videos, which must not ask the hosts again.
  const visit = useRef({});
  const subscribe = useCallback(
    (onChange: () => void) => {
      const unsubscribe = sourceHealthStore.subscribe(onChange);
      sourceHealthStore.getState().check(sources, visit.current);
      return () => {
        unsubscribe();
        sourceHealthStore.getState().check([], visit.current);
      };
    },
    [sources],
  );
  return useSyncExternalStore(subscribe, getAnswers, getAnswers);
};
