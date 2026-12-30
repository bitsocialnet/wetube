import { useEffect, useMemo, useState } from 'react';
import { useComment, useEditedComment, type Comment } from '@bitsocial/bitsocial-react-hooks';
import { getChannelAddressFromHandle, getChannelIdentifier, getListing, isFromAnotherChannel } from '../lib/channels';
import { getBlock, isAdultChannel } from '../lib/moderation';
import { useChannel } from './use-channel';
import { useChannelRole } from './use-channel-role';
import { useReportError } from './use-report-error';

// An offline channel sends no record, and its posts must open all the same.
const CHANNEL_WAIT_MS = 5_000;

/** What a page about one post of a channel needs, a video's or a feed post's: the post, its channel and what this app may show. */
export const useChannelPost = (channelHandle: string | undefined, cid: string) => {
  const channelAddress = getChannelAddressFromHandle(channelHandle) ?? '';
  const community = useMemo(() => getChannelIdentifier(channelAddress), [channelAddress]);
  // A blocked address is not even loaded. The post and the channel can then name a blocked one the link did not.
  const linkBlock = getBlock([channelAddress], cid);
  const comment = useComment(linkBlock ? undefined : { commentCid: cid, community });
  useReportError(comment.error);
  const { editedComment } = useEditedComment({ comment });
  const latest = editedComment ?? comment;
  // The post's own address can be missing until its first update.
  const post = useMemo(() => ({ ...latest, communityAddress: latest.communityAddress ?? channelAddress }) as Comment, [latest, channelAddress]);
  const channel = useChannel(linkBlock ? undefined : channelAddress);
  const role = useChannelRole(channel);
  const listing = getListing(channelAddress);
  // Only the channel's record says whether all of it is adult, and a post often arrives first. Reviewed channels need no wait.
  const [waitedFor, setWaitedFor] = useState<string>();
  useEffect(() => {
    const timer = window.setTimeout(() => setWaitedFor(channelAddress), CHANNEL_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [channelAddress]);
  const channelKnown = Boolean(listing || channel.updatedAt || channel.error || waitedFor === channelAddress);
  const channelIds = [channelAddress, listing?.address, listing?.publicKey, channel.publicKey, channel.name];
  return {
    post,
    loaded: Boolean(post.timestamp) && channelKnown,
    channel,
    channelAddress,
    role,
    block: linkBlock ?? getBlock([latest.communityAddress, latest.communityPublicKey, latest.communityName, channel.publicKey, channel.name]),
    /** The post's real channel, when the link named another one. */
    movedTo: isFromAnotherChannel(latest, channelIds) ? (latest.communityAddress as string | undefined) : undefined,
    /** The post or its whole channel is marked as adult; the people who run the channel see their own posts. */
    adult: Boolean(post.nsfw || isAdultChannel(channel)) && !role,
  };
};
