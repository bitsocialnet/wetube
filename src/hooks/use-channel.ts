import { useMemo } from 'react';
import { useCommunity } from '@bitsocial/bitsocial-react-hooks';
import { useReportError } from './use-report-error';
import { getChannelIdentifier } from '../lib/channels';

/** The Bitsocial community behind a channel address. onlyIfCached reads what feeds already loaded. */
export const useChannel = (address: string | undefined, options: { onlyIfCached?: boolean } = {}) => {
  const community = useMemo(() => (address ? getChannelIdentifier(address) : undefined), [address]);
  const channel = useCommunity({ community, onlyIfCached: options.onlyIfCached });
  useReportError(channel.error);
  return channel;
};
