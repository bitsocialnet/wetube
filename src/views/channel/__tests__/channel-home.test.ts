import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ChannelHome } from '../channel-home';

const { useFeed } = vi.hoisted(() => ({ useFeed: vi.fn() }));
vi.mock('@bitsocial/bitsocial-react-hooks', () => ({ useFeed, useCommunities: () => ({ communities: [] }) }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('../../../components/post-card', () => ({ PostCard: () => 'loaded post' }));
vi.mock('../../../components/video-card', () => ({ VideoCard: () => 'loaded video' }));

const empty = { state: 'succeeded', feed: [], hasMore: false, communityKeysWithUnavailableSort: [] };
const loaded = { ...empty, feed: [{ cid: 'QmItem' }] };
const failed = { ...empty, state: 'failed', hasMore: true };
const render = () =>
  renderToStaticMarkup(
    createElement(MemoryRouter, null, createElement(ChannelHome, { channelAddress: 'channel.bso', communities: [{ name: 'channel.bso' }], runsChannel: false })),
  );

describe('Channel Home shelves', () => {
  it('keeps loaded posts visible when the video feed fails', () => {
    useFeed.mockReturnValueOnce(failed).mockReturnValueOnce(loaded);
    const html = render();
    expect(html).toContain('loaded post');
    expect(html).toContain('try_again');
    expect(html).not.toContain('channel_no_videos_or_posts');
  });

  it('offers a retry for failed posts alongside loaded videos', () => {
    useFeed.mockReturnValueOnce(loaded).mockReturnValueOnce(failed);
    const html = render();
    expect(html).toContain('loaded video');
    expect(html).toContain('try_again');
  });

  it('offers one retry when the whole channel fails', () => {
    useFeed.mockReturnValueOnce(failed).mockReturnValueOnce(failed);
    expect(render().match(/try_again/g)).toHaveLength(1);
  });

  it('only reports an empty channel when both feeds finished without results', () => {
    const unavailable = { ...empty, communityKeysWithUnavailableSort: ['channel.bso'] };
    useFeed.mockReturnValueOnce(empty).mockReturnValueOnce(unavailable);
    expect(render()).not.toContain('channel_no_videos_or_posts');
    useFeed.mockReturnValueOnce(unavailable).mockReturnValueOnce(unavailable);
    expect(render().match(/sort_unavailable/g)).toHaveLength(1);
    useFeed.mockReturnValueOnce(empty).mockReturnValueOnce(empty);
    expect(render()).toContain('channel_no_videos_or_posts');
  });
});
