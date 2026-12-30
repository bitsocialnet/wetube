import { afterEach, describe, expect, it, vi } from 'vitest';
import { createViewReporter, readPeerTubeVideo } from '../peertube';

const API = 'https://tube.example/api/v1/videos/abc';
const UUID = '9c9de5e8-0a1e-484a-b099-e80766180a6d';
const file = (height: number, extra = {}) => ({ fileUrl: `https://cdn.example/${height}.mp4`, resolution: { id: height }, ...extra });
const read = (body: object) => readPeerTubeVideo({ uuid: UUID, ...body }, API);

describe('readPeerTubeVideo', () => {
  it('plays the stream first, then the best file up to 1080p and the smallest', () => {
    const video = read({ streamingPlaylists: [{ playlistUrl: '/static/master.m3u8' }], files: [file(480), file(2160), file(1080), file(240)] });
    expect(video?.playUrls).toEqual(['https://tube.example/static/master.m3u8', 'https://cdn.example/1080.mp4', 'https://cdn.example/240.mp4']);
    expect(video?.viewsUrl).toBe(`https://tube.example/api/v1/videos/${UUID}/views`);
  });

  it('plays a file above 1080p when there is no other, once', () => {
    expect(read({ files: [file(2160)] })?.playUrls).toEqual(['https://cdn.example/2160.mp4']);
  });

  it('skips sound-only files, and silent ones whose sound is in another file', () => {
    const sound = file(0, { hasAudio: true, hasVideo: false });
    expect(read({ files: [sound] })).toBeUndefined();
    expect(read({ files: [file(1080, { hasAudio: false, hasVideo: true }), sound] })).toBeUndefined();
    expect(read({ files: [file(1080, { hasAudio: true, hasVideo: true }), sound] })?.playUrls).toEqual(['https://cdn.example/1080.mp4']);
    // A video without any sound.
    expect(read({ files: [file(720, { hasAudio: false, hasVideo: true })] })?.playUrls).toEqual(['https://cdn.example/720.mp4']);
  });

  it('takes the widest landscape thumbnail, or the preview of older servers', () => {
    const files = [file(720)];
    const thumbnails = [
      { fileUrl: 'https://cdn.example/small.jpg', width: 280, height: 157 },
      { fileUrl: 'https://cdn.example/square.jpg', width: 1400, height: 1400 },
      { fileUrl: 'https://cdn.example/large.jpg', width: 1280, height: 720 },
    ];
    expect(read({ files, thumbnails, previewPath: '/old.jpg' })?.posterUrl).toBe('https://cdn.example/large.jpg');
    expect(read({ files, previewPath: '/old.jpg' })?.posterUrl).toBe('https://tube.example/old.jpg');
    expect(read({ files, previewPath: null })?.posterUrl).toBeUndefined();
  });

  it('leaves live streams, unsafe addresses and other answers alone', () => {
    expect(read({ isLive: true, streamingPlaylists: [{ playlistUrl: 'https://cdn.example/live.m3u8' }] })).toBeUndefined();
    expect(
      read({
        files: [
          { fileUrl: 'javascript:alert(1)', resolution: { id: 720 } },
          { fileUrl: 'http://cdn.example/a.mp4', resolution: { id: 480 } },
        ],
      }),
    ).toBeUndefined();
    expect(readPeerTubeVideo({ title: 'An oEmbed answer', html: '' }, API)).toBeUndefined();
    expect(readPeerTubeVideo(undefined, API)).toBeUndefined();
    expect(read({ files: 'none', streamingPlaylists: [null], thumbnails: {} })).toBeUndefined();
  });
});

describe('createViewReporter', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reports every five seconds, and says when the viewer jumped', () => {
    const post = vi.fn<(url: string, init: RequestInit) => Promise<Response>>().mockResolvedValue(new Response());
    vi.stubGlobal('fetch', post);
    const report = createViewReporter('https://tube.example/views');
    report(12.7, 0);
    report(14, 1_300);
    report(17.8, 5_100);
    // Twice the speed, then a jump ahead and one back.
    report(27.8, 10_100);
    report(90, 15_100);
    report(3, 20_100);
    expect(post.mock.calls.map(([, { body }]) => String(body))).toEqual([
      'currentTime=12&viewEvent=seek',
      'currentTime=17',
      'currentTime=27',
      'currentTime=90&viewEvent=seek',
      'currentTime=3&viewEvent=seek',
    ]);
  });
});
