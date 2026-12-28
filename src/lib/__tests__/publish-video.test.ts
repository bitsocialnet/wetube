import { describe, expect, it } from 'vitest';
import { EMPTY_DRAFT, getDraftMirrors, getDraftProblem, toVideoDraft, toVideoEdit, toVideoPost } from '../publish-video';
import { getVideoSources, splitVideoContent } from '../video-sources';

const IPFS = 'ipfs://bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi/film.webm';
const draft = { ...EMPTY_DRAFT, title: '  A quiet film ', link: ' https://media.example/film.webm ' };

describe('publishing a video', () => {
  it('publishes a title and a link alone when there is nothing else', () => {
    expect(toVideoPost(draft)).toEqual({ title: 'A quiet film', link: 'https://media.example/film.webm' });
  });

  it('writes a description and mirrors that read back the same', () => {
    const mirrors = ['https://cdn.example/film(1).mp4?signature=a!', IPFS];
    const post = toVideoPost({ ...draft, description: 'Shot in one day.', mirrors: ['', draft.link, ...mirrors, mirrors[0]], nsfw: true });
    expect(post.nsfw).toBe(true);
    expect(splitVideoContent(post.content)).toEqual({ description: 'Shot in one day.', mirrorUrls: mirrors });
    expect(getVideoSources({ ...post }).map(({ url }) => url)).toEqual([post.link, ...mirrors]);
    expect(toVideoDraft(post)).toEqual({ title: post.title, link: post.link, description: 'Shot in one day.', mirrors, nsfw: true });
  });

  it("keeps an ipfs:// mirror next to a gateway's own link to the file", () => {
    expect(getDraftMirrors({ link: IPFS.replace('ipfs://', 'https://ipfs.filebase.io/ipfs/'), mirrors: [IPFS, IPFS] })).toEqual([IPFS]);
  });

  it.each([
    [{ title: ' ' }, 'title'],
    [{ link: 'http://localhost/film.webm' }, 'link'],
    [{ link: IPFS }, 'link'],
    [{ link: 'https://example.org/article' }, 'link'],
    [{ link: 'https://user:secret@cdn.example/film.mp4' }, 'link'],
    [{ mirrors: ['https://example.org/article'] }, 'mirror'],
    [{ mirrors: ['https://cdn.example/one.mp4\nhttps://cdn.example/two.webm'] }, 'mirror'],
    [{ description: 'é'.repeat(20_000) }, 'length'],
    [{ mirrors: ['', '  '] }, undefined],
  ])('checks %o', (changes, problem) => {
    expect(getDraftProblem({ ...draft, ...changes })).toBe(problem);
  });

  it('asks nothing about the title and link of a published video, which cannot change', () => {
    expect(getDraftProblem({ ...draft, title: '', link: 'https://cdn.example/stream?id=1' }, true)).toBeUndefined();
  });

  it("keeps the links of the creator's own description apart from the mirrors", () => {
    const description = 'An essay.\n\nSources:\nhttps://en.wikipedia.org/wiki/Film\nhttps://youtu.be/dQw4w9WgXcQ\n\nThanks';
    const post = toVideoPost({ ...draft, description, mirrors: ['https://cdn.example/film.mp4'] });
    expect(splitVideoContent(post.content)).toEqual({ description, mirrorUrls: ['https://cdn.example/film.mp4'] });
    const own = `Mirrors:\nhttps://example.org/article\n\n${description}`;
    expect(toVideoDraft(toVideoPost({ ...draft, description: own, mirrors: ['https://cdn.example/film.mp4'] })).mirrors).toEqual(['https://cdn.example/film.mp4']);
  });
});

describe('editing a video', () => {
  const post = {
    title: 'Film',
    link: 'https://media.example/film.webm',
    content: `Old text\n\nMirrors:\n${IPFS}`,
    edit: { flairs: [{ text: 'Documentary' }], spoiler: false, content: 'x' },
  };

  it('changes mirrors and description and repeats the other settings of the last edit', () => {
    const edit = toVideoEdit(post, { ...toVideoDraft(post), description: 'New text', mirrors: ['https://cdn.example/film.mp4'] });
    expect(edit).toEqual({ content: 'New text\n\nMirrors:\nhttps://cdn.example/film.mp4', nsfw: false, spoiler: false, flairs: [{ text: 'Documentary' }] });
  });

  it("saves a list of the author's own that holds links WeTube cannot play", () => {
    const own = { ...post, content: 'Mirrors:\nhttps://rumble.example/v123-foo.html\nhttps://odysee.com/@me/foo' };
    const opened = toVideoDraft(own);
    expect(getDraftProblem(opened, true)).toBeUndefined();
    const { content } = toVideoEdit(own, opened);
    expect(toVideoDraft({ ...own, content })).toEqual(opened);
    expect(content).toContain('https://rumble.example/v123-foo.html');
  });

  it('clears everything with content pkc-js still applies', () => {
    const { content } = toVideoEdit(post, { ...toVideoDraft(post), description: '', mirrors: [] });
    expect(content).toBeTruthy();
    expect(splitVideoContent(content)).toEqual({ description: '', mirrorUrls: [] });
  });
});
