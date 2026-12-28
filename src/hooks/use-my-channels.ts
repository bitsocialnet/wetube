import { useMemo } from 'react';
import { useAccountCommunities } from '@bitsocial/bitsocial-react-hooks';
import { canPublish, type ChannelRole } from './use-channel-role';

export interface MyChannel {
  address: string;
  title?: string;
  avatarUrl?: string;
}

/** The channels the account can publish to: those on the node it is connected to, and any it owns elsewhere and has visited. */
export const useMyChannels = (): MyChannel[] => {
  const { accountCommunities } = useAccountCommunities();
  return useMemo(
    () =>
      Object.values(accountCommunities).flatMap((community): MyChannel[] =>
        canPublish((community.role as { role?: ChannelRole } | undefined)?.role)
          ? [{ address: community.address as string, title: community.title, avatarUrl: community.suggested?.avatarUrl }]
          : [],
      ),
    [accountCommunities],
  );
};
