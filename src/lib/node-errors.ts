import type { TFunction } from 'i18next';
import { isTimestamp } from './format';

/** What to tell an owner whose node did not create their channel. Forge RPC gives out a limited number of free ones a day. */
export const getNodeErrorText = (t: TFunction, error: Error, language: string) => {
  const { limit, retryAt } = (error as Error & { data?: { limit?: unknown; retryAt?: unknown } }).data ?? {};
  if (limit === 'newFreeCommunitiesPerDay' && isTimestamp(retryAt)) {
    return t('channel_daily_limit', { date: new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(retryAt * 1000) });
  }
  return error.message || t('publish_failed');
};
