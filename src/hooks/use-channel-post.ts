import { useMemo } from 'react';
import { useComment, useEditedComment, type Comment } from '@bitsocial/bitsocial-react-hooks';
import { getChannelAddressFromHandle, getChannelIdentifier, getListing, isFromAnotherChannel } from '../lib/channels';
import { getBlock } from '../lib/moderation';
import { useChannel } from './use-channel';
import { useChannelRole } from './use-channel-role';
import { useReportError } from './use-report-error';

/** What a page about one post of a channel needs, a video's or a feed post's: the post, its channel and what this app may show. */
export const useChannelPost = (channelHandle: string | undefined, cid: string) => {
  const channelAddress = getChannelAddressFromHandle(channelHandle) ?? '';
  const community = useMemo(() => getChannelIdentifier(channelAddress), [channelAddress]);
  // A blocked address is not even loaded. The post and the channel can then name a blocked one the link did not.
  const linkBlock = getBlock([channelAddress], cid);
  const comment = useComment(linkBlock ? undefined : { commentCid: cid, community });
  useReportError(comment.error);
  const { editedComment } = useEditedComment({ comment });
  const post = editedComment ?? comment;
  const channel = useChannel(linkBlock ? undefined : channelAddress);
  const role = useChannelRole(channel);
  const listing = getListing(channelAddress);
  const channelIds = [channelAddress, listing?.address, listing?.publicKey, channel.publicKey, channel.name];
  return {
    // The post's own address can be missing until its first update.
    post: { ...post, communityAddress: post.communityAddress ?? channelAddress } as Comment,
    loaded: Boolean(post.timestamp),
    channel,
    channelAddress,
    role,
    block: linkBlock ?? getBlock([post.communityAddress, post.communityPublicKey, channel.publicKey, channel.name]),
    /** The post's real channel, when the link named another one. */
    movedTo: isFromAnotherChannel(post, channelIds) ? (post.communityAddress as string | undefined) : undefined,
    /** The post asks for the adult gate; the people who run the channel see their own posts. */
    adult: Boolean(post.nsfw) && !role,
  };
};
