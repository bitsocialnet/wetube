import { useMemo } from 'react';
import { useCommunities, type CommentsFilter, type CommunityIdentifier } from '@bitsocial/bitsocial-react-hooks';
import { getAdultChannelIds, withModeration } from '../lib/moderation';
import { usePreferences } from './use-preferences';

const NO_CHANNELS: CommunityIdentifier[] = [];

interface ListFilterOptions {
  /** Adult posts show here whatever the setting says: on a channel the viewer runs, and on an adult one they chose to open. */
  showsAdult?: boolean;
  /** The channels of the feed, to leave out those marked as adult. A channel's own page asks before it opens instead. */
  communities?: CommunityIdentifier[];
}

/** Every feed's filter goes through here, so no list shows what this app blocks or the viewer has not asked for. */
export const useListFilter = (filter: CommentsFilter, { showsAdult = false, communities = NO_CHANNELS }: ListFilterOptions = {}): CommentsFilter => {
  const { showAdult } = usePreferences();
  const adult = showAdult || showsAdult;
  // The feed itself loads the channels.
  const channels = useCommunities({ communities: adult ? NO_CHANNELS : communities, onlyIfCached: true }).communities;
  const adultChannels = getAdultChannelIds(channels).join(' ');
  return useMemo(() => withModeration(filter, adult, adultChannels ? adultChannels.split(' ') : []), [filter, adult, adultChannels]);
};
