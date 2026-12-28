interface FeedPost {
  cid?: string;
  timestamp?: number;
  upvoteCount?: number;
  downvoteCount?: number;
  lastReplyTimestamp?: number;
}

const score = (post: FeedPost) => (post.upvoteCount ?? 0) - (post.downvoteCount ?? 0);
const newest = (a: FeedPost, b: FeedPost) => (b.timestamp ?? 0) - (a.timestamp ?? 0);
// The same formula as the hooks' "hot": twelve and a half hours of age weigh as much as ten times the likes.
const hotScore = (post: FeedPost) => {
  const likes = score(post) + 1;
  return Math.sign(likes) * Math.log10(Math.max(Math.abs(likes), 1)) + (post.timestamp ?? 0) / 45_000;
};

/** The posts in a feed's order, whichever channel they came from first. */
export const sortFeedPosts = <T extends FeedPost>(posts: T[], sort: string): T[] => {
  const sorted = [...posts].sort((a, b) => newest(a, b) || (a.cid ?? '').localeCompare(b.cid ?? ''));
  if (sort === 'hot') return sorted.sort((a, b) => hotScore(b) - hotScore(a));
  if (sort === 'topAll') return sorted.sort((a, b) => score(b) - score(a));
  if (sort === 'active') return sorted.sort((a, b) => (b.lastReplyTimestamp ?? b.timestamp ?? 0) - (a.lastReplyTimestamp ?? a.timestamp ?? 0));
  return sorted;
};
