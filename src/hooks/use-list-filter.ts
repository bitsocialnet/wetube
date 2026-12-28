import { useMemo } from 'react';
import type { CommentsFilter } from '@bitsocial/bitsocial-react-hooks';
import { withModeration } from '../lib/moderation';
import { usePreferences } from './use-preferences';

/**
 * Every feed's filter goes through here, so no list shows what this app blocks or the viewer has not asked for.
 * On a channel the viewer runs, adult posts always show: they put them there and must be able to manage them.
 */
export const useListFilter = (filter: CommentsFilter, runsChannel = false): CommentsFilter => {
  const { showAdult } = usePreferences();
  const adult = showAdult || runsChannel;
  return useMemo(() => withModeration(filter, adult), [filter, adult]);
};
