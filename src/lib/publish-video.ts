import type { ChallengeVerification, Comment, UsePublishCommentOptions } from '@bitsocial/bitsocial-react-hooks';
import { parseVideoSource, replaceVideoMirrors, type VideoSource } from './video-sources';

export interface VideoDraft {
  title: string;
  url: string;
  mirrors: readonly string[];
}

type VideoPost = { title: string; link: string; content?: string };
type InvalidDraft = 'invalid_video_title' | 'invalid_video_url' | 'invalid_video_mirror';

const playableSource = (link: string) => {
  if (/[\s<>]/.test(link) || !URL.canParse(link)) return undefined;
  const url = new URL(link);
  if (url.username || url.password) return undefined;
  return parseVideoSource(link);
};

const prepareMirrorUrls = (primary: VideoSource | undefined, mirrors: readonly string[]): string[] | 'invalid_video_mirror' => {
  const seen = new Set(primary ? [primary.playUrl] : []);
  const mirrorUrls: string[] = [];
  for (const line of mirrors) {
    const mirror = line.trim();
    if (!mirror) continue;
    const source = playableSource(mirror);
    if (!source) return 'invalid_video_mirror';
    // An ipfs:// mirror stays portable even if the author's current gateway is also the primary URL.
    const sourceKey = /^ipfs:\/\//i.test(mirror) ? source.url : source.playUrl;
    if (!seen.has(sourceKey)) {
      seen.add(sourceKey);
      mirrorUrls.push(mirror);
    }
  }
  return mirrorUrls;
};

export const prepareVideoPost = ({ title, url, mirrors }: VideoDraft): VideoPost | InvalidDraft => {
  const trimmedTitle = title.trim();
  if (!trimmedTitle) return 'invalid_video_title';
  const link = url.trim();
  const primary = playableSource(link);
  // Forge channels enable pkc-js's requirePostLink, which accepts only HTTPS for the post's link.
  if (!primary || !/^https:\/\//i.test(link) || link.length > 2000) return 'invalid_video_url';
  const mirrorUrls = prepareMirrorUrls(primary, mirrors);
  if (typeof mirrorUrls === 'string') return mirrorUrls;
  return { title: trimmedTitle, link, ...(mirrorUrls.length ? { content: ['Mirrors:', ...mirrorUrls].join('\n') } : {}) };
};

export const prepareVideoMirrorEdit = (post: Comment, mirrors: readonly string[], initialContent: string) => {
  const content = post.content ?? '';
  if (content !== initialContent) return 'video_mirrors_changed';
  const primary = post.link ? parseVideoSource(post.link, { linkHtmlTagName: post.linkHtmlTagName }) : undefined;
  const mirrorUrls = prepareMirrorUrls(primary, mirrors);
  if (typeof mirrorUrls === 'string') return mirrorUrls;
  // A community distributes only the most recent author edit. Carry forward the author's
  // other editable settings, without copying moderation overrides from the top-level post.
  const previous = post.edit;
  return {
    content: replaceVideoMirrors(content, mirrorUrls),
    ...(typeof previous?.spoiler === 'boolean' && { spoiler: previous.spoiler }),
    ...(typeof previous?.nsfw === 'boolean' && { nsfw: previous.nsfw }),
    ...(typeof previous?.deleted === 'boolean' && { deleted: previous.deleted }),
    ...(Array.isArray(previous?.flairs) && { flairs: previous.flairs }),
  };
};

// The publish hooks resolve when an attempt starts. Resolve its result only after the channel
// verifies the publication, keeping each attempt tied to the callbacks it registered.
const createConfirmation = <T>(getResult: (verification: ChallengeVerification, publication?: Comment) => T | undefined, errorKey: string) => {
  let resolve: ((result: T) => void) | undefined;
  let reject: ((error: Error) => void) | undefined;
  const fail = () => reject?.(new Error(errorKey));
  const callbacks: Pick<UsePublishCommentOptions, 'onChallengeVerification' | 'onError' | 'onChallenge'> = {
    async onChallengeVerification(verification, publication) {
      const result = verification.challengeSuccess ? getResult(verification, publication) : undefined;
      if (result !== undefined) resolve?.(result);
      else fail();
    },
    onError(_error, _comment, info) {
      if (info?.final) fail();
    },
    async onChallenge(_challenge, publication, abandon) {
      // WeTube's host config exempts the owner. Never keep an unexpected interactive challenge running.
      try {
        if (abandon) await abandon();
        else await publication?.stop?.();
      } catch {
        fail();
        return;
      }
      reject?.(new Error('video_publish_challenge'));
    },
  };
  return {
    callbacks,
    publish: (start: () => Promise<void>) =>
      new Promise<T>((onSuccess, onFailure) => {
        resolve = onSuccess;
        reject = onFailure;
        void start().catch(fail);
      }),
  };
};

export const createPublishConfirmation = () =>
  createConfirmation((verification) => {
    const cid = verification.commentUpdate?.cid;
    return typeof cid === 'string' && cid ? cid : undefined;
  }, 'video_publish_failed');

export interface ConfirmedMirrorEdit {
  content: string;
  timestamp: number;
  signature?: string;
}

export const createMirrorEditConfirmation = (commentCid: string | undefined) =>
  createConfirmation<ConfirmedMirrorEdit>((_verification, edit) => {
    if (!commentCid || edit?.commentCid !== commentCid || typeof edit.content !== 'string' || typeof edit.timestamp !== 'number') return undefined;
    const signature = edit.signature?.signature;
    return { content: edit.content, timestamp: edit.timestamp, ...(typeof signature === 'string' && { signature }) };
  }, 'video_edit_failed');
