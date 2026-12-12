import { useRef } from 'react';
import { useAccount, useIsAccountComment, usePublishCommentEdit, type Comment } from '@bitsocial/bitsocial-react-hooks';
import { createMirrorEditConfirmation, prepareVideoMirrorEdit, type ConfirmedMirrorEdit } from '../lib/publish-video';

export const useCanEditVideoMirrors = (post: Comment) => {
  const isAuthor = useIsAccountComment({ comment: post });
  // An immutable post can be playable before useComment receives the community's first update.
  // Only that update carries later author edits, including the mirrors we would replace.
  return Boolean(isAuthor && post.cid && typeof post.updatedAt === 'number' && !post.parentCid && !post.deleted && !post.removed);
};

interface MirrorEditOptions {
  post: Comment;
  channelAddress: string;
  initialContent: string;
  mirrors: readonly string[];
}

export const useEditVideoMirrors = ({ post, channelAddress, initialContent, mirrors }: MirrorEditOptions) => {
  const account = useAccount();
  const canEdit = useCanEditVideoMirrors(post);
  const prepared = prepareVideoMirrorEdit(post, mirrors, initialContent);
  const confirmation = createMirrorEditConfirmation(post.cid);
  const inFlight = useRef<Promise<ConfirmedMirrorEdit> | undefined>(undefined);
  const { publishCommentEdit } = usePublishCommentEdit({
    ...(typeof prepared === 'string' ? {} : prepared),
    accountName: account?.name,
    author: { address: account?.signer?.address },
    communityAddress: post.communityPublicKey || post.communityAddress || post.communityName || channelAddress,
    commentCid: post.cid,
    ...confirmation.callbacks,
  });
  return async () => {
    if (inFlight.current) return inFlight.current;
    if (!canEdit || !account?.signer?.address || !account.name) throw new Error('video_edit_failed');
    if (typeof prepared === 'string') throw new Error(prepared);
    try {
      inFlight.current = confirmation.publish(publishCommentEdit);
      return await inFlight.current;
    } finally {
      inFlight.current = undefined;
    }
  };
};
