import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchVideoTitle } from '../video-details';
import { parseVideoSource } from '../video-sources';

const source = (url: string) => {
  const parsed = parseVideoSource(url);
  if (!parsed) throw new Error(`not a source: ${url}`);
  return parsed;
};
const answer = (body: unknown, status = 200) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json(body, { status })),
  );

afterEach(() => vi.unstubAllGlobals());

describe('fetchVideoTitle', () => {
  it('reads oEmbed titles and PeerTube names', async () => {
    answer({ title: ' Big Buck Bunny ' });
    expect(await fetchVideoTitle(source('https://youtu.be/aqz-KE-bpKQ'))).toBe('Big Buck Bunny');
    answer({ name: 'Using Linux At Work' });
    expect(await fetchVideoTitle(source('https://tilvids.com/w/5dHFbTuzgWM1dYPQ5s4q2m'))).toBe('Using Linux At Work');
  });

  it('gives up quietly', async () => {
    answer({ title: 'Bad Request' }, 400);
    expect(await fetchVideoTitle(source('https://youtu.be/aqz-KE-bpKQ'))).toBeUndefined();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    expect(await fetchVideoTitle(source('https://youtu.be/aqz-KE-bpKQ'))).toBeUndefined();
  });

  it('does not ask hosts without a public answer', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    expect(await fetchVideoTitle(source('https://example.com/video.mp4'))).toBeUndefined();
    expect(fetch).not.toHaveBeenCalled();
  });
});
