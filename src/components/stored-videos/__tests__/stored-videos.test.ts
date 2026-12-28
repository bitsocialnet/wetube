import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { StoredVideos } from '../stored-videos';

const { useComment } = vi.hoisted(() => ({ useComment: vi.fn() }));
vi.mock('@bitsocial/bitsocial-react-hooks', () => ({ useComment, useCommunity: () => ({}) }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('../../video-card', () => ({ VideoCard: () => 'video card' }));

const videos = [{ cid: 'QmVideo', channelAddress: 'channel.bso' }];
const post = { cid: 'QmVideo', communityAddress: 'channel.bso', timestamp: 1, link: 'https://cdn.example/film.mp4' };
const render = (removable: boolean) => renderToStaticMarkup(createElement(StoredVideos, { videos, ...(removable && { removeLabel: 'remove', onRemove: () => {} }) }));

describe('StoredVideos', () => {
  it('keeps an adult video removable without showing it, and leaves it out of a list that cannot remove it', () => {
    useComment.mockReturnValue({ ...post, nsfw: true });
    const html = render(true);
    expect(html).toContain('adult_note');
    expect(html).toContain('>remove<');
    expect(html).not.toContain('video card');
    expect(render(false)).not.toContain('adult_note');
  });

  it('shows the other videos', () => {
    useComment.mockReturnValue(post);
    expect(render(true)).toContain('video card');
  });
});
