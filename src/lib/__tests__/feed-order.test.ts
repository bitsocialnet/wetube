import { describe, expect, it } from 'vitest';
import { sortFeedPosts } from '../feed-order';

const now = 1_800_000_000;
const post = (cid: string, daysOld: number, upvoteCount = 0, lastReplyTimestamp?: number) => ({
  cid,
  timestamp: now - daysOld * 86_400,
  upvoteCount,
  downvoteCount: 0,
  lastReplyTimestamp,
});
const old = post('old', 30, 900);
const liked = post('liked', 1, 40);
const fresh = post('fresh', 0);
const revived = post('revived', 20, 0, now);

const order = (sort: string, posts = [old, liked, fresh, revived]) => sortFeedPosts(posts, sort).map(({ cid }) => cid);

describe('sortFeedPosts', () => {
  it('gives the same order whichever channel answered first', () => {
    expect(order('hot', [revived, fresh, liked, old])).toEqual(order('hot'));
    expect(order('hot')).toEqual(['fresh', 'liked', 'revived', 'old']);
  });

  it('follows the chosen sort', () => {
    expect(order('new')).toEqual(['fresh', 'liked', 'revived', 'old']);
    expect(order('topAll')).toEqual(['old', 'liked', 'fresh', 'revived']);
    expect(order('active')[0]).toBe('fresh');
    expect(order('active')[1]).toBe('revived');
  });
});
