import { useMemo } from 'react';
import { useAccount, useAccountCommunities } from '@bitsocial/bitsocial-react-hooks';
import { canPublish, getChannelRole, type ChannelRole } from './use-channel-role';

export interface MyChannel {
  address: string;
  title?: string;
  avatarUrl?: string;
}

/**
 * The channels the account can publish to: those it owns on the node it is connected to, and any it owns
 * elsewhere and has visited. The hook calls every channel of the node owned, but a node can host other
 * people's channels, so the channel's own record decides once it has loaded.
 */
export const useMyChannels = (): MyChannel[] => {
  const author: string | undefined = useAccount()?.author?.address;
  const { accountCommunities } = useAccountCommunities();
  return useMemo(
    () =>
      Object.values(accountCommunities).flatMap((community): MyChannel[] => {
        const role = community.updatedAt ? getChannelRole(community.roles, author) : (community.role as { role?: ChannelRole } | undefined)?.role;
        return canPublish(role) ? [{ address: community.address as string, title: community.title, avatarUrl: community.suggested?.avatarUrl }] : [];
      }),
    [accountCommunities, author],
  );
};
