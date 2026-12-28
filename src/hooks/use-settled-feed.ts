import { useEffect, useMemo, useState } from 'react';
import type { Comment } from '@bitsocial/bitsocial-react-hooks';
import { sortFeedPosts } from '../lib/feed-order';

const SETTLE_MS = 1_500;

/**
 * useFeed appends each channel's posts as the channel loads, so the videos on screen never move, but the
 * order of the first page depends on which channel answered first. This holds a mixed feed until every
 * channel has posts in it, or a moment has passed, and sorts what arrived; later posts go after it.
 * Key the component by the feed's options, so each feed settles once.
 */
export const useSettledFeed = (feed: Comment[], channelCount: number, sort: string) => {
  const [settledCount, setSettledCount] = useState<number>();
  const arrived = useMemo(() => new Set(feed.map((post) => post.communityAddress)).size, [feed]);
  const complete = feed.length > 0 && arrived >= channelCount;
  if (settledCount === undefined && complete) setSettledCount(feed.length);

  const waiting = feed.length > 0 && settledCount === undefined && !complete;
  const count = feed.length;
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setTimeout(() => setSettledCount((current) => current ?? count), SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [waiting, count]);

  return useMemo(() => {
    if (settledCount === undefined) return [];
    return [...sortFeedPosts(feed.slice(0, settledCount), sort), ...feed.slice(settledCount)];
  }, [feed, settledCount, sort]);
};
