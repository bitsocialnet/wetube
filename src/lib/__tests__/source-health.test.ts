import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkSource, getUrgency, getVideoProblem, type SourceHealth } from '../source-health';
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

  it('reports a dead source even when others are left', () => {
    expect(getVideoProblem([youtube, vimeo, file], answers([youtube, 'gone'], [vimeo, 'works'], [file, 'works']))).toEqual({
      gone: [youtube],
      noAnswer: [],
      left: [vimeo, file],
    });
  });

  it('puts videos with nothing left first and those that only lack a backup last', () => {
    const single = getVideoProblem([youtube], answers([youtube, 'works']));
    const broken = getVideoProblem([youtube, file], answers([youtube, 'gone'], [file, 'works']));
    const dead = getVideoProblem([youtube, file], answers([youtube, 'gone'], [file, 'no-answer']));
    expect([single, broken, dead].map((problem) => problem && getUrgency(problem))).toEqual([2, 1, 0]);
  });
});
