import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Subscriptions from '../subscriptions';
import { HOME_CHANNELS } from '../../../data/channels';

const { useAccount, useCommunities, useFeed } = vi.hoisted(() => ({ useAccount: vi.fn(), useCommunities: vi.fn(), useFeed: vi.fn() }));
vi.mock('@bitsocial/bitsocial-react-hooks', () => ({ useAccount, useCommunities, useFeed, useEditedComment: () => ({}) }));
// The page holds a mixed feed for a moment; what it shows afterwards is what these tests read.
vi.mock('../../../hooks/use-settled-feed', () => ({ useSettledFeed: (feed: unknown) => feed }));
vi.mock('../../../hooks/use-channel', () => ({ useChannel: () => ({}) }));
vi.mock('../../../data/blocklist', () => ({ BLOCKED_CHANNELS: [{ id: 'blocked.bso', reason: 'illegal', added: '2026-12-30' }], BLOCKED_POSTS: [] }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, values?: { number?: string }) => (values?.number ? key + ' ' + values.number : key), i18n: { language: 'en' } }),
}));

const render = () => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(Subscriptions)));
const post = { cid: 'QmVideo', communityAddress: 'other.bso', link: 'https://example.org/movie.mp4', title: 'Film' };
const ready = { feed: [], hasMore: false, state: 'succeeded', communityKeysWithUnavailableSort: [], communityKeysWithNewerPosts: [] };

describe('Subscriptions', () => {
  beforeEach(() => {
    useAccount.mockReset().mockReturnValue({ id: 'one', subscriptions: ['other.bso'] });
    useCommunities.mockReset().mockReturnValue({ communities: [] });
    useFeed.mockReset().mockReturnValue(ready);
  });

  it('waits for the account, then offers browsing when there are no subscriptions', () => {
    useAccount.mockReturnValueOnce(undefined).mockReturnValueOnce({ subscriptions: [] });
    expect(render()).toContain('loading_videos');
    const html = render();
    expect(html).toContain('subscriptions_empty');
    expect(html).toContain('href="/"');
    expect(useFeed).not.toHaveBeenCalled();
  });

  it('loads only the active subscriptions, including raw keys and channels outside Home', () => {
    const key = HOME_CHANNELS[0].address;
    useAccount.mockReturnValue({ subscriptions: [key, 'other.bso'] });
    const html = render();
    const options = useFeed.mock.calls[0][0];
    expect(options.communities).toEqual([{ publicKey: key }, { name: 'other.bso' }]);
    expect(options.sortType).toBe('new');
    expect(options.filter.filter(post)).toBe(true);
    expect(options.filter.filter({ ...post, removed: true })).toBe(false);
    expect(options.filter.filter({ title: 'text only' })).toBe(false);
    expect(html).toContain('href="/@other.bso"');
    expect(html).toContain('no_videos_yet');
  });

  it('neither loads nor names a blocked channel', () => {
    useAccount.mockReturnValue({ subscriptions: ['Blocked.bso', 'other.bso'] });
    const html = render();
    expect(useFeed.mock.calls[0][0].communities).toEqual([{ name: 'other.bso' }]);
    expect(html).not.toMatch(/blocked\.bso/i);
  });

  it('leaves out every video of a channel marked as adult', () => {
    useCommunities.mockReturnValue({ communities: [undefined, { address: 'other.bso', features: { safeForWork: false } }] });
    render();
    const { filter } = useFeed.mock.calls[0][0].filter;
    expect(filter(post)).toBe(false);
    expect(filter({ ...post, communityAddress: 'day.bso' })).toBe(true);
  });

  it('distinguishes a terminal first-load failure from retrying peers even when both have more pages', () => {
    useFeed.mockReturnValueOnce({ ...ready, state: 'failed', hasMore: true }).mockReturnValueOnce({ ...ready, state: 'fetching-ipns', hasMore: true });
    const failed = render();
    expect(failed).toContain('try_again');
    expect(failed).not.toContain('loading_videos');
    const loading = render();
    expect(loading).toContain('loading_videos');
    expect(loading).not.toContain('try_again');
  });

  it('does not report an empty channel or endless loading when its sort is unavailable', () => {
    useFeed.mockReturnValue({ ...ready, communityKeysWithUnavailableSort: ['other.bso'] });
    const html = render();
    expect(html).toContain('sort_unavailable');
    expect(html).not.toContain('no_videos_yet');
    expect(html).not.toContain('loading_videos');
  });

  it('shows and loads a listed channel once even when both its name and key are followed', () => {
    const { address, publicKey } = HOME_CHANNELS.find((channel) => channel.publicKey)!;
    useAccount.mockReturnValue({ subscriptions: [address, publicKey] });
    useFeed.mockReturnValue({ ...ready, communityKeysWithUnavailableSort: [publicKey] });
    const html = render();
    expect(html.split(`href="/@${address}"`)).toHaveLength(2);
    expect(useFeed.mock.calls[0][0].communities).toEqual([{ name: address, publicKey }]);
    expect(html).toContain('sort_unavailable');
    expect(html).not.toContain('no_videos_yet');

    useAccount.mockReturnValue({ subscriptions: [address, publicKey, 'other.bso'] });
    expect(render()).toContain('no_videos_yet');
  });

  it('keeps partial results, offers new videos and counts distinct sources on the cards', () => {
    useAccount.mockReturnValue({ subscriptions: ['other.bso', 'silent.bso'] });
    useFeed.mockReturnValue({
      ...ready,
      communityKeysWithUnavailableSort: ['silent.bso'],
      communityKeysWithNewerPosts: ['other.bso'],
      feed: [post, { ...post, cid: 'QmTwo', title: 'Second', content: 'Mirrors:\nhttps://example.org/movie.mp4\nhttps://example.net/movie.mp4' }],
    });
    const html = render();
    expect(html).toContain('sort_unavailable');
    expect(html).toContain('new_videos');
    expect(html).toContain('href="/@other.bso/v/QmVideo"');
    // One source is named by its host, several by their number.
    expect(html).toContain('>example.org<');
    expect(html).toContain('x_sources 2');
    expect(html).toContain('watch_later · Film');
  });
});
