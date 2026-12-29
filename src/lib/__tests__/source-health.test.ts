import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkSource, getUrgency, getVideoProblem, withOwnEdits, type SourceHealth } from '../source-health';
import { parseVideoSource, type VideoSource } from '../video-sources';

afterEach(() => vi.unstubAllGlobals());

const source = (url: string) => parseVideoSource(url) as VideoSource;
const youtube = source('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
const vimeo = source('https://vimeo.com/76979871');
const file = source('https://archive.org/download/sintel/sintel.mp4');
const odysee = source('https://odysee.com/@channel:1/video:2');
const answers = (...entries: [VideoSource, SourceHealth][]) => Object.fromEntries(entries.map(([{ playUrl }, health]) => [playUrl, health]));

describe('checkSource', () => {
  it.each([
    [200, 'works'],
    [404, 'gone'],
    [403, 'gone'],
    [429, 'unknown'],
  ])('reads %s from the host as %s', async (status, health) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status })),
    );
    expect(await checkSource(youtube)).toBe(health);
  });

  it('tells a silent host from one that says the video is gone', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    expect(await checkSource(youtube)).toBe('no-answer');
  });

  it.each([
    ['https://archive.org/download/sintel/sintel.mp4', 'no-answer'],
    ['https://archive.org/download/sintel/sintel.webm', 'no-answer'],
    ['https://archive.org/download/sintel/sintel.ogv', 'unknown'],
    ['https://archive.org/download/sintel/SINTEL.MOV?download=1', 'unknown'],
    ['https://archive.org/download/sintel/sintel.avi', 'unknown'],
    ['https://ipfs.io/ipfs/bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi', 'no-answer'],
  ])('reads a failure of %s as %s in a browser that plays only MP4 and WebM', async (url, health) => {
    vi.stubGlobal('window', { setTimeout, clearTimeout });
    vi.stubGlobal('document', {
      createElement: () => ({
        load: () => {},
        removeAttribute: () => {},
        canPlayType: (type: string) => (['video/mp4', 'video/webm'].includes(type) ? 'maybe' : ''),
        set src(_: string) {
          queueMicrotask(() => (this as unknown as { onerror: () => void }).onerror());
        },
      }),
    });
    expect(await checkSource(parseVideoSource(url, { linkHtmlTagName: 'video' }) as VideoSource)).toBe(health);
  });

  it('claims nothing about a host that cannot be asked', async () => {
    const host = vi.fn();
    vi.stubGlobal('fetch', host);
    expect(await checkSource(odysee)).toBe('unknown');
    expect(host).not.toHaveBeenCalled();
  });
});

describe('getVideoProblem', () => {
  it('finds nothing wrong with two sources that work or cannot be checked', () => {
    expect(getVideoProblem([youtube, file], answers([youtube, 'works'], [file, 'works']))).toBeUndefined();
    expect(getVideoProblem([youtube, odysee], answers([youtube, 'works'], [odysee, 'unknown']))).toBeUndefined();
  });

  it('reports a single source before it has been checked', () => {
    expect(getVideoProblem([youtube], {})).toEqual({ gone: [], noAnswer: [], left: [youtube] });
  });

  it('reports a dead mirror even when others are left', () => {
    const health = answers([youtube, 'works'], [vimeo, 'gone'], [file, 'works']);
    expect(getVideoProblem([youtube, vimeo, file], health, youtube.playUrl)).toEqual({ gone: [vimeo], noAnswer: [], left: [youtube, file] });
  });

  it('reports a dead post link, which cannot change, only until two mirrors play', () => {
    const health = answers([youtube, 'gone'], [vimeo, 'works'], [file, 'works']);
    expect(getVideoProblem([youtube, file], health, youtube.playUrl)).toEqual({ gone: [youtube], noAnswer: [], left: [file] });
    expect(getVideoProblem([youtube, vimeo, file], health, youtube.playUrl)).toBeUndefined();
  });

  it('puts videos with nothing left first and those that only lack a backup last', () => {
    const single = getVideoProblem([youtube], answers([youtube, 'works']));
    const broken = getVideoProblem([youtube, file], answers([youtube, 'gone'], [file, 'works']));
    const dead = getVideoProblem([youtube, file], answers([youtube, 'gone'], [file, 'no-answer']));
    expect([single, broken, dead].map((problem) => problem && getUrgency(problem))).toEqual([2, 1, 0]);
  });
});

describe('withOwnEdits', () => {
  const posts = [
    { cid: 'a', content: 'listed', edit: { timestamp: 20 } },
    { cid: 'b', content: 'listed' },
  ];

  it('shows the latest change the list does not have yet', () => {
    const edits = [
      { commentCid: 'b', timestamp: 31, content: 'second' },
      { commentCid: 'b', timestamp: 30, content: 'first' },
      { commentCid: 'b', timestamp: 32 },
    ];
    expect(withOwnEdits(posts, edits).map(({ content }) => content)).toEqual(['listed', 'second']);
  });

  it('keeps the adult mark of the latest change, which the edit form starts from', () => {
    const edits = [
      { commentCid: 'b', timestamp: 30, content: 'mine', nsfw: true },
      { commentCid: 'b', timestamp: 31, content: 'newer' },
    ];
    expect(withOwnEdits(posts, edits)[1]).toEqual({ cid: 'b', content: 'newer', nsfw: true });
  });

  it.each([
    ['deleted', { deleted: true }],
    ['removed', { commentModeration: { removed: true } }],
  ])('marks a video the account just %s', (mark, edit) => {
    expect(withOwnEdits(posts, [{ commentCid: 'b', timestamp: 30, ...edit }])[1]).toEqual({ cid: 'b', content: 'listed', [mark]: true });
  });

  it('keeps what the channel lists once it is as new', () => {
    expect(withOwnEdits(posts, [{ commentCid: 'a', timestamp: 20, content: 'mine' }])).toEqual(posts);
  });
});
