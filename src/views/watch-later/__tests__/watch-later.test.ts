import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import WatchLater from '../watch-later';

const { useComment, useWatchLater } = vi.hoisted(() => ({ useComment: vi.fn(), useWatchLater: vi.fn() }));

vi.mock('@bitsocial/bitsocial-react-hooks', () => ({ useComment }));
vi.mock('../../../hooks/use-watch-later', () => ({ useWatchLater }));
vi.mock('../../../components/video-card', () => ({ VideoCard: () => createElement('article', null, 'loaded video') }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, values?: { error?: string }) => (values?.error ? `${key} ${values.error}` : key) }),
}));

const cid = 'QmdjGz3c7arTDSFANF3EHFREcpQtkUy8SJY4m125AW1wdJ';
const save = (channelAddress: string) => useWatchLater.mockReturnValue([{ cid, channelAddress, savedAt: 1 }]);

describe('Watch Later', () => {
  beforeEach(() => {
    useComment.mockReset().mockReturnValue({});
    useWatchLater.mockReset();
  });

  it('shows a visible error for a retired channel address without requesting that address', () => {
    save('videos-posting.ETH');
    const html = renderToStaticMarkup(createElement(WatchLater));

    expect(html).toContain('could_not_load_video videos-posting.ETH');
    expect(html).not.toContain('loading_video');
    expect(html).toContain('remove_watch_later');
    expect(useComment).toHaveBeenCalledWith(undefined);
  });

  it('keeps loading and rendering cards from current channels', () => {
    save('other-channel.bso');
    expect(renderToStaticMarkup(createElement(WatchLater))).toContain('loading_video');
    expect(useComment).toHaveBeenCalledWith({ commentCid: cid, community: { name: 'other-channel.bso' }, autoUpdate: false });

    useComment.mockReturnValue({ timestamp: 123, link: 'https://video.example/test.mp4' });
    expect(renderToStaticMarkup(createElement(WatchLater))).toContain('loaded video');
  });

  it('lets the viewer remove a saved post that lost its playable sources', () => {
    save('other-channel.bso');
    useComment.mockReturnValue({ timestamp: 123 });
    const html = renderToStaticMarkup(createElement(WatchLater));
    expect(html).toContain('no_playable_source');
    expect(html).toContain('remove_watch_later');
    expect(html).not.toContain('loaded video');
  });

  it('shows a load error when the current channel lookup fails', () => {
    save('other-channel.bso');
    useComment.mockReturnValue({ error: new Error('lookup failed') });
    expect(renderToStaticMarkup(createElement(WatchLater))).toContain('could_not_load_video lookup failed');
  });
});
