import type { CommentsFilter, Community } from '@bitsocial/bitsocial-react-hooks';
import { CID } from 'multiformats/cid';
import { BLOCKED_CHANNELS, BLOCKED_POSTS, type BlocklistEntry } from '../data/blocklist';
import { getListing } from './channels';

/**
 * One post's CID can be written in several ways (Qm…, bafy…, k2…) and pkc-js opens them all, so posts are
 * compared by the hash inside. What this parser refuses, pkc-js, which uses the same one, does not open either.
 */
const getPostKey = (cid: string) => {
  try {
    return String(CID.parse(cid).multihash.bytes);
  } catch {
    return cid;
  }
};

const channels = new Map(BLOCKED_CHANNELS.map((entry) => [entry.id.toLowerCase(), entry]));
const posts = new Map(BLOCKED_POSTS.map((entry) => [getPostKey(entry.id), entry]));

/**
 * The blocklist entry for a channel or one of its posts, if this app does not show it. The list can hold a
 * channel's name or its public key, and a link can use either, so pass every address known for the channel.
 */
export const getBlock = (channelIds: (string | undefined)[], cid?: string): BlocklistEntry | undefined =>
  (cid && posts.size > 0 && posts.get(getPostKey(cid))) || channelIds.map((id) => id && channels.get(id.toLowerCase())).find((entry) => entry) || undefined;

/** True for a channel someone has reviewed for the home page. */
export const isListedChannel = (address: string) => getListing(address) !== undefined;

type ModeratedPost = { cid?: string; communityAddress?: string; communityPublicKey?: string; communityName?: string; nsfw?: boolean };

/** True for a channel whose record says it is not safe for work. Most say nothing about it, and count as safe. */
export const isAdultChannel = (channel: Community | undefined) => channel?.features?.safeForWork === false;

/**
 * What a channel edit must carry to set or lift its adult mark. An edit made on the channel's own node replaces every
 * feature, so the others come along. One sent from elsewhere is merged into them, so the mark is lifted with true:
 * leaving it out would keep it.
 */
export const getAdultMarkEdit = (channel: Community | undefined, adult: boolean) =>
  adult === isAdultChannel(channel) ? {} : { features: { ...channel?.features, safeForWork: !adult } };

/** Every address of the channels that mark all they publish as adult; their posts can carry any of them. */
export const getAdultChannelIds = (list: (Community | undefined)[]) =>
  list
    .flatMap((channel) => (channel && isAdultChannel(channel) ? [channel.address, channel.name, channel.publicKey] : []))
    .flatMap((id) => (id ? [id.toLowerCase()] : []));

/** True when a list of videos or posts may show this one. */
export const isAllowedInLists = (post: ModeratedPost, showAdult: boolean, adultChannelIds: string[] = []) => {
  const ids = [post.communityAddress, post.communityPublicKey, post.communityName];
  const adult = post.nsfw || ids.some((id) => id && adultChannelIds.includes(id.toLowerCase()));
  return (showAdult || !adult) && !getBlock(ids, post.cid);
};

/** A feed filter that also leaves out blocked and, unless the viewer asked for them, adult posts. */
export const withModeration = ({ key, filter }: CommentsFilter, showAdult: boolean, adultChannelIds: string[] = []): CommentsFilter => ({
  key: [key, showAdult ? 'adult' : 'safe', ...adultChannelIds].join(':'),
  filter: (comment) => isAllowedInLists(comment, showAdult, adultChannelIds) && filter(comment),
});
