import { useAccount } from '@bitsocial/bitsocial-react-hooks';
import type { useChannel } from './use-channel';

export type ChannelRole = 'owner' | 'admin' | 'moderator';

/** An author's role in a channel, from the roles in the channel's own record. */
export const getChannelRole = (roles: unknown, author: string | undefined): ChannelRole | undefined =>
  author ? (roles as Record<string, { role?: ChannelRole } | undefined> | undefined)?.[author]?.role : undefined;

/** The account's role in a channel. */
export const useChannelRole = (channel: ReturnType<typeof useChannel>) => getChannelRole(channel.roles, useAccount()?.author?.address);

/** Only the owner publishes videos: a channel refuses everyone else's (lib/new-channel.ts). */
export const canPublish = (role: ChannelRole | undefined) => role === 'owner';

/** Channels take changes to their name, description and pictures from the owner and admins. */
export const canCustomize = (role: ChannelRole | undefined) => role === 'owner' || role === 'admin';
