import { useSyncExternalStore } from 'react';
import { getHistory, getWatchedFraction, getWatchedVideo, subscribeHistory } from '../lib/watch-history';

/** The videos opened in this browser, newest first. */
export const useWatchHistory = () => useSyncExternalStore(subscribeHistory, getHistory, getHistory);

/** How much of a video has played, from 0 to 1. */
export const useWatchedFraction = (cid: string) =>
  useSyncExternalStore(
    subscribeHistory,
    () => getWatchedFraction(getWatchedVideo(cid)),
    () => 0,
  );
