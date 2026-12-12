import { useRef } from 'react';
import { useAccount, usePublishComment } from '@bitsocial/bitsocial-react-hooks';
import { readHostedChannels } from '../lib/forge-hosting';
import { createPublishConfirmation, prepareVideoPost, type VideoDraft } from '../lib/publish-video';

export const usePublishVideo = ({ accountName, channelAddress, ...draft }: VideoDraft & { accountName: string; channelAddress: string }) => {
  const account = useAccount({ accountName });
  const prepared = prepareVideoPost(draft);
  const confirmation = createPublishConfirmation();
  const inFlight = useRef<Promise<string> | undefined>(undefined);
  const { publishComment } = usePublishComment({
    ...(typeof prepared === 'string' ? {} : prepared),
    accountName,
    communityAddress: channelAddress,
    // Channel creation grants the owner role to this signing identity, even for named accounts.
    author: { address: account?.signer?.address },
    ...confirmation.callbacks,
  });
  return async () => {
    if (inFlight.current) return inFlight.current;
    if (typeof prepared === 'string') throw new Error(prepared);
    if (!accountName || !account?.signer?.address || !readHostedChannels(account).some(({ address }) => address === channelAddress)) {
      throw new Error('video_publish_failed');
    }
    try {
      inFlight.current = confirmation.publish(publishComment);
      return await inFlight.current;
    } finally {
      inFlight.current = undefined;
    }
  };
};
