import { useAccount } from '@bitsocial/bitsocial-react-hooks';
import type { useChannel } from './use-channel';

export type ChannelRole = 'owner' | 'admin' | 'moderator';

/** The account's role in a channel, read from the channel's own record. */
export const useChannelRole = (channel: ReturnType<typeof useChannel>): ChannelRole | undefined => {
  const address: string | undefined = useAccount()?.author?.address;
  const roles = channel.roles as Record<string, { role?: ChannelRole } | undefined> | undefined;
  return address ? roles?.[address]?.role : undefined;
};

/** Whether the role may publish videos and change the channel. Moderators only moderate its comments. */
export const canPublish = (role: ChannelRole | undefined) => role === 'owner' || role === 'admin';
