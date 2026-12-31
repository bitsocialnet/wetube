import type { TFunction } from 'i18next';
import { isTimestamp } from './format';

/** The limits of a Forge RPC node, by the name it refuses with. The first three are the node's own, the others the owner's. */
const limitTexts = new Map<unknown, 'channel_node_full' | 'channel_owner_limit' | 'channel_storage_limit'>([
  ['newFreeCommunitiesPerDay', 'channel_node_full'],
  ['maxHostedCommunities', 'channel_node_full'],
  ['maxRunningCommunities', 'channel_node_full'],
  ['maxCommunities', 'channel_owner_limit'],
  ['storage.maxTotalSize', 'channel_storage_limit'],
]);

/** What to tell an owner whose node did not create or start their channel. */
export const getNodeErrorText = (t: TFunction, error: Error, language: string) => {
  const { limit, requiredPermission, reason, retryAt } = (error as Error & { data?: Record<string, unknown> }).data ?? {};
  if (limit === 'newFreeCommunitiesPerDay' && isTimestamp(retryAt)) {
    return t('channel_daily_limit', { date: new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(retryAt * 1000) });
  }
  const text = limitTexts.get(limit ?? requiredPermission);
  if (text) return t(text);
  // The message is only a word such as "Conflict" when the node gives a reason.
  return (typeof reason === 'string' && reason) || error.message || t('publish_failed');
};
