import type { Comment } from '@bitsocial/bitsocial-react-hooks';
import { joinVideoContent, parseVideoSource, splitVideoContent } from './video-sources';

export interface VideoDraft {
  title: string;
  /** The post's link, which cannot change once it is published. */
  link: string;
  description: string;
  /** More places the same video plays from, tried in this order after the link. */
  mirrors: string[];
  nsfw: boolean;
}

export interface VideoPost {
  title: string;
  link: string;
  content?: string;
  nsfw?: boolean;
}

export const EMPTY_DRAFT: VideoDraft = { title: '', link: '', description: '', mirrors: [], nsfw: false };

// pkc-js refuses longer links, and whole publications over 40 KB.
const MAX_LINK_LENGTH = 2_000;
const MAX_CONTENT_BYTES = 30_000;

/** The source at an address someone typed, or undefined when WeTube cannot play it or it holds a password. */
export const getDraftSource = (value: string) => {
  const url = value.trim();
  if (!url || /[\s<>]/.test(url) || url.length > MAX_LINK_LENGTH || !URL.canParse(url)) return undefined;
  const { username, password } = new URL(url);
  return username || password ? undefined : parseVideoSource(url);
};

/** Channels require an https link in every post, so ipfs:// and http:// can only be mirrors. */
export const isValidPostLink = (value: string) => /^https:\/\//i.test(value.trim()) && Boolean(getDraftSource(value));

/** The mirrors to publish: what WeTube can play, without blanks, repeats or the link itself. */
export const getDraftMirrors = ({ link, mirrors }: Pick<VideoDraft, 'link' | 'mirrors'>): string[] => {
  const primary = getDraftSource(link)?.playUrl;
  const seen = new Set(primary ? [primary] : []);
  return mirrors.flatMap((value) => {
    const source = getDraftSource(value);
    // An ipfs:// address outlives the gateway it plays through, so it is kept next to a gateway's own link.
    const key = source && (/^ipfs:/i.test(source.url) ? source.url : source.playUrl);
    if (!key || seen.has(key)) return [];
    seen.add(key);
    return [value.trim()];
  });
};

export type DraftProblem = 'title' | 'link' | 'mirror' | 'length';

/** The first thing to fix before a draft can be published. A published video keeps the title and link it has. */
export const getDraftProblem = (draft: VideoDraft, published = false): DraftProblem | undefined => {
  if (!published && !draft.title.trim()) return 'title';
  if (!published && !isValidPostLink(draft.link)) return 'link';
  if (draft.mirrors.some((mirror) => mirror.trim() && !getDraftSource(mirror))) return 'mirror';
  if (new TextEncoder().encode(joinVideoContent(draft.description, draft.mirrors)).length > MAX_CONTENT_BYTES) return 'length';
  return undefined;
};

export const toVideoPost = (draft: VideoDraft): VideoPost => {
  const content = joinVideoContent(draft.description, getDraftMirrors(draft));
  return { title: draft.title.trim(), link: draft.link.trim(), ...(content && { content }), ...(draft.nsfw && { nsfw: true }) };
};

export const toVideoDraft = (post: Comment): VideoDraft => {
  const { description, mirrorUrls } = splitVideoContent(post.content);
  return { title: post.title ?? '', link: post.link ?? '', description, mirrors: mirrorUrls, nsfw: Boolean(post.nsfw) };
};

/** The author's edit that turns a published video into the draft. Its title and link stay as published. */
export const toVideoEdit = (post: Comment, draft: VideoDraft) => {
  // A channel hands out only the author's latest edit, so it repeats what earlier ones set.
  const previous = post.edit as Partial<Record<'spoiler' | 'flairs', unknown>> | undefined;
  return {
    // pkc-js ignores an edit with empty content; a heading without links reads as no mirrors.
    content: joinVideoContent(draft.description, getDraftMirrors(draft)) || 'Mirrors:',
    nsfw: draft.nsfw,
    ...(typeof previous?.spoiler === 'boolean' && { spoiler: previous.spoiler }),
    ...(Array.isArray(previous?.flairs) && { flairs: previous.flairs }),
  };
};
