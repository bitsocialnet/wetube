import type { CommentsFilter } from '@bitsocial/bitsocial-react-hooks';
import { BLOCKED_CHANNELS, BLOCKED_POSTS, type BlocklistEntry } from '../data/blocklist';
import { getListing } from './channels';

const byId = (entries: BlocklistEntry[]) => new Map(entries.map((entry) => [entry.id.toLowerCase(), entry]));
const channels = byId(BLOCKED_CHANNELS);
const posts = byId(BLOCKED_POSTS);

/**
 * The blocklist entry for a channel or one of its posts, if this app does not show it. The list can hold a
 * channel's name or its public key, and a link can use either, so pass every address known for the channel.
 */
export const getBlock = (channelIds: (string | undefined)[], cid?: string): BlocklistEntry | undefined =>
  (cid && posts.get(cid.toLowerCase())) || channelIds.map((id) => id && channels.get(id.toLowerCase())).find((entry) => entry) || undefined;

/** True for a channel someone has reviewed for the home page. */
export const isListedChannel = (address: string) => getListing(address) !== undefined;

type ModeratedPost = { cid?: string; communityAddress?: string; communityPublicKey?: string; nsfw?: boolean };

/** True when a list of videos or posts may show this one. */
export const isAllowedInLists = (post: ModeratedPost, showAdult: boolean) =>
  (showAdult || !post.nsfw) && !getBlock([post.communityAddress, post.communityPublicKey], post.cid);

/** A feed filter that also leaves out blocked and, unless the viewer asked for them, adult posts. */
export const withModeration = ({ key, filter }: CommentsFilter, showAdult: boolean): CommentsFilter => ({
  key: `${key}:${showAdult ? 'adult' : 'safe'}`,
  filter: (comment) => isAllowedInLists(comment, showAdult) && filter(comment),
});
