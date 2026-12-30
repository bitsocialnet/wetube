import { useEffect, useState } from 'react';
import type { Community } from '@bitsocial/bitsocial-react-hooks';
import { getListing } from '../lib/channels';

// An offline channel sends no record, and its posts must open all the same.
const CHANNEL_WAIT_MS = 5_000;

/**
 * False while a channel's record can still arrive. Only that says whether the whole channel is adult, and a post often
 * arrives first. Reviewed channels need no wait.
 */
export const useChannelKnown = (channelAddress: string, channel: Community) => {
  const [waitedFor, setWaitedFor] = useState<string>();
  useEffect(() => {
    const timer = window.setTimeout(() => setWaitedFor(channelAddress), CHANNEL_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [channelAddress]);
  return Boolean(getListing(channelAddress) || channel.updatedAt || channel.error || waitedFor === channelAddress);
};
