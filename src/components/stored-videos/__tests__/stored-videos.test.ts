import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StoredVideos } from '../stored-videos';

const { useComment, useCommunity } = vi.hoisted(() => ({ useComment: vi.fn(), useCommunity: vi.fn() }));
vi.mock('@bitsocial/bitsocial-react-hooks', () => ({ useComment, useCommunity }));
vi.mock('../../../data/blocklist', () => ({ BLOCKED_CHANNELS: [], BLOCKED_POSTS: [{ id: 'QmBlocked', reason: 'privacy', added: '2026-12-30' }] }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('../../video-card', () => ({ VideoCard: () => 'video card' }));

const videos = [{ cid: 'QmVideo', channelAddress: 'channel.bso' }];
const post = { cid: 'QmVideo', communityAddress: 'channel.bso', timestamp: 1, link: 'https://cdn.example/film.mp4' };
const render = (removable: boolean) => renderToStaticMarkup(createElement(StoredVideos, { videos, ...(removable && { removeLabel: 'remove', onRemove: () => {} }) }));

describe('StoredVideos', () => {
  beforeEach(() => void useCommunity.mockReturnValue({ updatedAt: 1 }));

  it('keeps an adult video removable without showing it, and leaves it out of a list that cannot remove it', () => {
    useComment.mockReturnValue({ ...post, nsfw: true });
    const html = render(true);
    expect(html).toContain('adult_note');
    expect(html).toContain('>remove<');
    expect(html).not.toContain('video card');
    expect(render(false)).not.toContain('adult_note');
  });

  it('does not load a blocked video, but lets the viewer remove it', () => {
    useComment.mockReset().mockReturnValue({});
    const html = renderToStaticMarkup(
      createElement(StoredVideos, { videos: [{ cid: 'QmBlocked', channelAddress: 'channel.bso' }], removeLabel: 'remove', onRemove: () => {} }),
    );
    expect(useComment).toHaveBeenCalledWith(undefined);
    expect(html).toContain('blocked_title');
    expect(html).toContain('>remove<');
  });

  it('shows the other videos', () => {
    useComment.mockReturnValue(post);
    expect(render(true)).toContain('video card');
  });

  it('holds a video back until its channel says whether it is adult', () => {
    useComment.mockReturnValue(post);
    useCommunity.mockReturnValue({});
    expect(render(true)).toContain('loading_video');
    expect(render(false)).toContain('loading_video');
    useCommunity.mockReturnValue({ updatedAt: 1, features: { safeForWork: false } });
    expect(render(true)).toContain('adult_note');
    expect(render(false)).not.toContain('video card');
  });

  it('leaves a liked comment out without waiting for its channel', () => {
    useComment.mockReturnValue({ ...post, link: undefined });
    useCommunity.mockReturnValue({});
    expect(render(false)).not.toContain('loading_video');
  });
});
