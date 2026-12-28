import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseCsv } from '../csv';
import { fetchFullDescription, fetchPeerTubeVideos, getImportOutcome, getPeerTubeVideosApi, mergeFoundVideos, parseTakeoutVideos } from '../import-videos';

afterEach(() => vi.unstubAllGlobals());

const HEADER =
  'Video ID,Approx Duration (ms),Video Description (Original),Channel ID,Video Title (Original),Video Title (Original) Language,Privacy,Video Create Timestamp,Video Publish Timestamp';

describe('parseCsv', () => {
  it('reads quoted commas, quotes and line breaks', () => {
    expect(parseCsv('\uFEFFa,b\r\n"1,5","say ""hi""\nthere"\n\n')).toEqual([
      ['a', 'b'],
      ['1,5', 'say "hi"\nthere'],
    ]);
  });
});

describe('parseTakeoutVideos', () => {
  it('lists the public videos with their text and date', () => {
    const csv = `${HEADER}\ndQw4w9WgXcQ,1000,"One, two\nthree",UC1,First,en,Public,2023-01-01T00:00:00+00:00,2023-01-02T00:00:00+00:00\naqz-KE-bpKQ,1000,,UC1,Hidden,en,Unlisted,2023-01-01T00:00:00+00:00,\n`;
    expect(parseTakeoutVideos(csv)).toEqual([
      { title: 'First', link: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', description: 'One, two\nthree', nsfw: false, publishedAt: 1_672_617_600 },
    ]);
  });

  it('refuses other files', () => {
    expect(parseTakeoutVideos('')).toBeUndefined();
    expect(parseTakeoutVideos('Name,Title\nx,y\n')).toBeUndefined();
  });

  it('refuses a file that does not say which videos are private', () => {
    expect(parseTakeoutVideos('Video ID,Video Title (Original),Datenschutz\ndQw4w9WgXcQ,Eins,Privat\n')).toBeUndefined();
  });
});

describe('PeerTube', () => {
  it.each([
    ['https://tilvids.com/c/thelinuxexperiment_channel/videos', 'https://tilvids.com/api/v1/video-channels/thelinuxexperiment_channel/videos'],
    ['https://peertube.example/a/ana', 'https://peertube.example/api/v1/accounts/ana/videos'],
    ['https://peertube.example/c/talks@other.example', 'https://peertube.example/api/v1/video-channels/talks%40other.example/videos'],
    ['https://peertube.example/w/abc', undefined],
    ['http://peertube.example/c/talks', undefined],
  ])('finds the list behind %s', (page, api) => {
    expect(getPeerTubeVideosApi(page)).toBe(api);
  });

  it('reads every page of a channel', async () => {
    const uuid = (index: number) => `e4b07da2-dfc3-423a-ad5b-${String(index).padStart(12, '0')}`;
    const fetched = vi.fn(async (input: string) => {
      const start = Number(new URL(input).searchParams.get('start'));
      const data = Array.from({ length: start === 0 ? 100 : 20 }, (_, index) => ({ uuid: uuid(start + index), name: `Talk ${start + index}` }));
      return Response.json({ total: 120, data });
    });
    vi.stubGlobal('fetch', fetched);
    const videos = await fetchPeerTubeVideos('https://peertube.example/api/v1/video-channels/talks/videos');
    expect(videos).toHaveLength(120);
    expect(videos[0].link).toBe(`https://peertube.example/videos/watch/${uuid(0)}`);
    expect(fetched).toHaveBeenCalledTimes(2);
  });

  it('links a followed video to its home server, unless that has no https', async () => {
    const uuid = 'e4b07da2-dfc3-423a-ad5b-000000000000';
    const data = ['https', 'http'].map((protocol) => ({ uuid, name: protocol, url: `${protocol}://home.example/videos/watch/${uuid}` }));
    vi.stubGlobal('fetch', async () => Response.json({ total: 2, data }));
    const videos = await fetchPeerTubeVideos('https://peertube.example/api/v1/video-channels/talks/videos');
    expect(videos.map(({ link }) => link)).toEqual([`https://home.example/videos/watch/${uuid}`, `https://peertube.example/videos/watch/${uuid}`]);
  });

  it('asks for the whole description only when it was shortened', async () => {
    const fetched = vi.fn(async () => Response.json({ description: 'All of it' }));
    vi.stubGlobal('fetch', fetched);
    const video = { title: 'x', link: 'x', nsfw: false, detailsUrl: 'https://peertube.example/api/v1/videos/x' };
    expect(await fetchFullDescription({ ...video, description: 'Short' })).toBe('Short');
    expect(fetched).not.toHaveBeenCalled();
    expect(await fetchFullDescription({ ...video, description: 'All of...' })).toBe('All of it');
  });
});

describe('mergeFoundVideos', () => {
  const video = (title: string, link: string, publishedAt?: number) => ({ title, link, description: '', nsfw: false, publishedAt });

  it('joins the same video of two sites and puts the oldest first', () => {
    const youTube = [
      video('New: a review!', 'https://youtu.be/dQw4w9WgXcQ', 20),
      video('Q&A', 'https://youtu.be/aqz-KE-bpKQ', 10),
      video('Q&A', 'https://youtu.be/YE7VzlLtp-4', 5),
    ];
    const peerTube = [
      video('new a  review', 'https://tube.example/w/ueTPWFuRseok2jWrq4fwTx', 21),
      video('Only here', 'https://tube.example/w/aeTPWFuRseok2jWrq4fwTx', 1),
    ];
    expect(mergeFoundVideos([youTube, peerTube]).map(({ title, mirrors }) => [title, mirrors])).toEqual([
      ['Only here', []],
      ['Q&A', []],
      ['Q&A', []],
      ['New: a review!', ['https://tube.example/w/ueTPWFuRseok2jWrq4fwTx']],
    ]);
  });

  it('knows a published video again after another list gave it a new link', () => {
    const [youTube, peerTube] = [video('Same', 'https://youtu.be/dQw4w9WgXcQ'), video('Same', 'https://tube.example/w/ueTPWFuRseok2jWrq4fwTx')];
    const outcomes = { [peerTube.link]: { state: 'done' }, [youTube.link]: { state: 'waiting' } } as const;
    const [merged] = mergeFoundVideos([[youTube], [peerTube]]);
    expect(merged.link).toBe(youTube.link);
    expect(getImportOutcome(outcomes, merged)).toEqual({ state: 'done' });
    expect(getImportOutcome({}, merged)).toBeUndefined();
  });

  it('keeps the adult mark of either site', () => {
    const adult = { ...video('Same', 'https://peertube.example/w/1'), nsfw: true };
    expect(mergeFoundVideos([[video('Same', 'https://youtu.be/1')], [adult]])).toMatchObject([
      { link: 'https://youtu.be/1', mirrors: ['https://peertube.example/w/1'], nsfw: true },
    ]);
  });

  it('never makes one video the mirror of another', () => {
    const peerTube = [
      video('Q&A', 'https://tube.example/w/ueTPWFuRseok2jWrq4fwTx', 1),
      video('Q&A', 'https://tube.example/w/aeTPWFuRseok2jWrq4fwTx', 2),
      video('Part 1.1', 'https://tube.example/w/beTPWFuRseok2jWrq4fwTx', 3),
    ];
    const lists = [[], [video('Q&A', 'https://youtu.be/aqz-KE-bpKQ', 4)], [video('Part 11', 'https://youtu.be/YE7VzlLtp-4', 5)]];
    for (const youTube of lists) {
      const merged = mergeFoundVideos([youTube, peerTube]);
      expect(merged).toHaveLength(youTube.length + peerTube.length);
      expect(merged.flatMap(({ mirrors }) => mirrors)).toEqual([]);
    }
  });
});
