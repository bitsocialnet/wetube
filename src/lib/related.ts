import { splitVideoContent } from './video-sources';

/** Why a video comes before the others next to the one on screen, shown on its card. */
export type RelatedReason = { kind: 'topic'; words: string[] } | { kind: 'channel' };

// Words too common to connect two videos, in the languages most posts use. Shorter words never count.
const COMMON = new Set(
  'about after also been before best from have here into just like more most much only other over part some than that their them then there these they this those very video what when where which while will with your para como este esta pour dans avec sont nicht eine auch oder'.split(
    ' ',
  ),
);

/** The words that say what a video is about: those of its title count, and those of its description help. */
export const getTopicWords = (title = '', description = '') => {
  const read = (text: string) =>
    new Set((text.toLocaleLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'’+#-]*/gu) ?? []).filter((word) => word.length > 3 && !COMMON.has(word) && !/^\d+$/.test(word)));
  return { title: read(title), description: read(description.replace(/https?:\/\/\S+/g, ' ').slice(0, 1_000)) };
};

const MAX_REASON_WORDS = 2;

interface RelatedPost {
  cid?: string;
  title?: string;
  content?: string;
  communityAddress?: string;
}

/**
 * Orders videos by how much they share with the one on screen: words of the title first, then the channel,
 * then the order they came in, which is popularity and needs no reason. It runs in the page; nobody learns what is being watched.
 */
export const rankRelated = <T extends RelatedPost>(current: Omit<RelatedPost, 'cid'>, candidates: T[]): { post: T; reason?: RelatedReason }[] => {
  const topic = getTopicWords(current.title, splitVideoContent(current.content).description);
  return candidates
    .map((post, index) => {
      const words = getTopicWords(post.title, splitVideoContent(post.content).description);
      const shared = [...words.title].filter((word) => topic.title.has(word));
      const mentioned = [...words.title].filter((word) => !topic.title.has(word) && topic.description.has(word));
      const sameChannel = post.communityAddress === current.communityAddress;
      const score = shared.length * 3 + mentioned.length + (sameChannel ? 1 : 0);
      const matches = [...shared, ...mentioned].slice(0, MAX_REASON_WORDS);
      const reason: RelatedReason | undefined = matches.length > 0 ? { kind: 'topic', words: matches } : sameChannel ? { kind: 'channel' } : undefined;
      return { post, reason, score, index };
    })
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ post, reason }) => ({ post, reason }));
};
