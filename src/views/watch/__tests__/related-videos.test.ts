import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { RelatedVideos } from '../related-videos';

const { useFeed, useSettledFeed } = vi.hoisted(() => ({ useFeed: vi.fn(), useSettledFeed: vi.fn() }));
vi.mock('@bitsocial/bitsocial-react-hooks', () => ({ useFeed, useCommunities: () => ({ communities: [] }) }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }) }));
vi.mock('../../../hooks/use-settled-feed', () => ({ useSettledFeed }));
vi.mock('../../../components/video-card', () => ({ VideoCard: ({ post }: { post: { cid: string } }) => post.cid }));

const current = { cid: 'QmCurrent', communityAddress: 'one.bso', title: 'Only video', link: 'https://example.org/one.mp4' };
const other = { ...current, cid: 'QmOther', title: 'Another' };
const render = (loaded: object[], settled: object[]) => {
  useFeed.mockReturnValue({ feed: loaded, hasMore: false, state: 'succeeded', communityKeysWithUnavailableSort: [], communityKeysWithNewerPosts: [] });
  useSettledFeed.mockReturnValue(settled);
  return renderToStaticMarkup(createElement(RelatedVideos, { channelAddress: 'one.bso', channelTitle: 'One', videoCid: 'QmCurrent', current }));
};

describe('RelatedVideos', () => {
  it('says so when the video on screen is the only one, but not while the feed settles', () => {
    expect(render([current], [current])).toContain('no_other_videos');
    expect(render([current, other], [])).not.toContain('no_other_videos');
    const html = render([current, other], [current, other]);
    expect(html).toContain('QmOther');
    expect(html).not.toContain('no_other_videos');
  });
});
