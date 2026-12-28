import { describe, expect, it, vi } from 'vitest';
import { getNewChannelOptions } from '../new-channel';
import { getAdultChannelIds, getBlock, isAllowedInLists, withModeration } from '../moderation';

vi.mock('../../data/blocklist', () => ({
  BLOCKED_CHANNELS: [
    { id: '12D3KooWBad', reason: 'illegal', added: '2026-12-28' },
    { id: 'named.bso', reason: 'spam', added: '2026-12-28' },
  ],
  BLOCKED_POSTS: [{ id: 'QmBad', reason: 'copyright', added: '2026-12-28' }],
}));

describe('getBlock', () => {
  it('finds a channel by any of its addresses, and a post in any channel', () => {
    expect(getBlock(['bad.bso', undefined, '12D3KooWBad'])?.reason).toBe('illegal');
    expect(getBlock(['good.bso'], 'QmBad')?.reason).toBe('copyright');
    expect(getBlock(['good.bso', undefined], 'QmGood')).toBeUndefined();
    expect(isAllowedInLists({ cid: 'QmGood', communityAddress: 'bad.bso', communityPublicKey: '12D3KooWBad' }, true)).toBe(false);
    // Blocked by name, while the post is addressed by the channel's key.
    expect(isAllowedInLists({ cid: 'QmGood', communityAddress: '12D3KooWKey', communityPublicKey: '12D3KooWKey', communityName: 'named.bso' }, true)).toBe(false);
  });
});

describe('isAllowedInLists', () => {
  it('leaves adult posts out until the viewer asks for them', () => {
    expect(isAllowedInLists({ cid: 'a', communityAddress: 'x' }, false)).toBe(true);
    expect(isAllowedInLists({ cid: 'a', communityAddress: 'x', nsfw: true }, false)).toBe(false);
    expect(isAllowedInLists({ cid: 'a', communityAddress: 'x', nsfw: true }, true)).toBe(true);
  });

  it('treats every post of an adult channel as adult, whichever address the post carries', () => {
    const adult = getAdultChannelIds([
      { address: 'Night.bso', name: 'Night.bso', publicKey: '12D3KooWNight', features: { nsfw: true } },
      { address: 'day.bso' },
      undefined,
    ]);
    expect(isAllowedInLists({ cid: 'a', communityAddress: 'night.bso' }, false, adult)).toBe(false);
    expect(isAllowedInLists({ cid: 'a', communityPublicKey: '12D3KooWNight' }, false, adult)).toBe(false);
    expect(isAllowedInLists({ cid: 'a', communityAddress: 'night.bso' }, true, adult)).toBe(true);
    expect(isAllowedInLists({ cid: 'a', communityAddress: 'day.bso' }, false, adult)).toBe(true);
    // Feeds are cached by key, so a channel found to be adult must change it.
    const filter = { key: 'videos', filter: () => true };
    expect(withModeration(filter, false, adult).key).not.toBe(withModeration(filter, false).key);
  });
});

describe('getNewChannelOptions', () => {
  it('lets only the owner post and always asks strangers for a check', () => {
    const options = getNewChannelOptions({ title: ' Mine ', description: ' ' }, 'owner-address', []);
    expect(options).toMatchObject({ title: 'Mine', roles: { 'owner-address': { role: 'owner' } }, features: { requirePostLink: true } });
    expect(options).not.toHaveProperty('description');
    expect(options.settings.challenges.map(({ name }) => name)).toEqual(['fail', 'text-math']);
    // pkc-js refuses the old field name, `role`.
    for (const { exclude } of options.settings.challenges) expect(exclude[0]).toEqual({ roles: ['owner'] });
    const withBlocker = getNewChannelOptions({ title: 'Mine', description: '' }, 'owner-address', ['@bitsocial/spam-blocker-challenge']);
    expect(withBlocker.settings.challenges[1].name).toBe('@bitsocial/spam-blocker-challenge');
  });
});
