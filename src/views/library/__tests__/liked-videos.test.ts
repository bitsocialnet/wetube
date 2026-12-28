import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { StoredVideo } from '../../../components/stored-videos';
import { LikedVideos } from '../liked-videos';

const { loaded, accountVotes } = vi.hoisted(() => ({ loaded: {} as Record<string, object>, accountVotes: [] as object[] }));
vi.mock('@bitsocial/bitsocial-react-hooks', () => ({
  useAccountVotes: () => ({ accountVotes }),
  useComments: ({ commentCids }: { commentCids: string[] }) => ({ comments: commentCids.map((cid) => loaded[cid]) }),
  useCommunities: () => ({ communities: [] }),
}));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('../../../components/stored-videos', () => ({ StoredVideos: ({ videos }: { videos: StoredVideo[] }) => videos.map(({ cid }) => `[${cid}]`).join('') }));

const like = (cid: string, comment?: object) => {
  accountVotes.push({ commentCid: cid, communityAddress: 'channel.bso' });
  if (comment) loaded[cid] = { cid, timestamp: 1, ...comment };
};
const render = () => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(LikedVideos)));

describe('LikedVideos', () => {
  it('says there are no liked videos when every like is on a comment', () => {
    for (let index = 0; index < 30; index++) like(`comment${index}`, { content: 'Nice', parentCid: 'video' });
    expect(render()).toContain('liked_empty');
  });

  it('fills the first page with videos, and with likes that have not loaded yet', () => {
    like('video', { link: 'https://cdn.example/film.mp4' });
    like('adult', { link: 'https://cdn.example/film.mp4', nsfw: true });
    like('loading');
    const html = render();
    expect(html).toContain('[video][loading]');
    expect(html).not.toContain('show_more');
  });
});
