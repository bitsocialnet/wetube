import { useEffect, useMemo, useRef } from 'react';
import { useAccountVote, usePublishVote, type Comment } from '@bitsocial/bitsocial-react-hooks';
import { useAccountAccess } from './use-account-access';
import { usePublicationCallbacks } from './use-publication-callbacks';

/**
 * The account's like or dislike on a post or comment. The counts from the hooks already include it. Voting the
 * same way again takes the vote back, as on YouTube.
 */
export const useVote = (comment: Comment | undefined) => {
  const { requireAccount } = useAccountAccess();
  const accountVote = useAccountVote({ commentCid: comment?.cid });
  const vote = (accountVote.vote ?? 0) as 1 | 0 | -1;
  const abandon = useRef<(() => Promise<void>) | undefined>(undefined);
  const callbacks = usePublicationCallbacks(abandon);
  const target = useMemo(
    () => ({ commentCid: comment?.cid, communityAddress: comment?.communityAddress, ...callbacks }),
    [comment?.cid, comment?.communityAddress, callbacks],
  );
  const like = usePublishVote(useMemo(() => ({ ...target, vote: vote === 1 ? 0 : 1 }), [target, vote]));
  const dislike = usePublishVote(useMemo(() => ({ ...target, vote: vote === -1 ? 0 : -1 }), [target, vote]));

  const publish = (publication: typeof like) => {
    if (!requireAccount()) return;
    abandon.current = publication.abandonPublish;
    void publication.publishVote();
  };
  // The publication of the last click keeps its callbacks after a render; only the way to abandon it changes.
  useEffect(() => () => void (abandon.current = undefined), []);

  return {
    vote,
    likes: comment?.upvoteCount ?? 0,
    dislikes: comment?.downvoteCount ?? 0,
    canVote: Boolean(comment?.cid && comment.communityAddress),
    toggleLike: () => publish(like),
    toggleDislike: () => publish(dislike),
  };
};
