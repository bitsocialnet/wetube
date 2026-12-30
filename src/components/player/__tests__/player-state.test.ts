import { describe, expect, it } from 'vitest';
import { parseVideoSource, type VideoSource } from '../../../lib/video-sources';
import { getInitialPlayerState, getPlayingSource, getPlayUrls, getSourceStatus, playerReducer } from '../player-state';

const sources = [
  'https://www.youtube.com/watch?v=SintelBlock',
  'https://video.blender.org/w/2PcJe5aZqozRvH7MJ8BTmC',
  'https://archive.org/download/Sintel/sintel.mp4',
].map((url) => parseVideoSource(url) as VideoSource);

const [youtube, peertube, file] = sources;
const initial = getInitialPlayerState(sources);
const fail = (state: typeof initial, source: VideoSource) => playerReducer(state, { type: 'fail', playUrl: source.playUrl, sources });
const confirm = (state: typeof initial, source: VideoSource) => playerReducer(state, { type: 'available', playUrl: source.playUrl });

describe('playerReducer', () => {
  it('moves to the next source that has not failed when the one on screen fails', () => {
    const state = fail(initial, youtube);
    expect(getPlayingSource(state, sources)).toBe(peertube);
    expect(getPlayingSource(fail(state, peertube), sources)).toBe(file);
  });

  it('records a late failure of another source without switching away from the one on screen', () => {
    const state = fail(initial, file);
    expect(getPlayingSource(state, sources)).toBe(youtube);
    expect(state.failedUrls).toEqual([file.playUrl]);
  });

  it('stays put when every source failed, and retries a failed source the viewer picks', () => {
    const state = sources.reduce(fail, initial);
    expect(state.failedUrls).toHaveLength(3);
    expect(getPlayingSource(state, sources)).toBe(file);
    const retried = playerReducer(state, { type: 'select', playUrl: youtube.playUrl });
    expect(getPlayingSource(retried, sources)).toBe(youtube);
    expect(retried.failedUrls).toEqual([peertube.playUrl, file.playUrl]);
    expect(retried.choices).toBe(1);
  });

  it("keeps a source's embed for when every other source has failed", () => {
    const failInOwnPlayer = (state: typeof initial, source: VideoSource) => playerReducer(state, { type: 'fail', playUrl: source.playUrl, sources, hasEmbed: true });
    const skipped = failInOwnPlayer(fail(initial, youtube), peertube);
    expect(getPlayingSource(skipped, sources)).toBe(file);
    expect(getSourceStatus(skipped, sources, peertube, 'available')).toBe('offline');
    const lastResort = fail(skipped, file);
    expect(getPlayingSource(lastResort, sources)).toBe(peertube);
    expect(lastResort.embedUrls).toEqual([peertube.playUrl]);
    expect(lastResort.failedUrls).toEqual([youtube.playUrl, file.playUrl]);
    expect(getSourceStatus(lastResort, sources, peertube)).toBe('playing');
    // Its server then says the video is gone.
    expect(fail(lastResort, peertube).failedUrls).toHaveLength(3);
    // Choosing it by hand tries WeTube's own player again.
    expect(playerReducer(lastResort, { type: 'select', playUrl: peertube.playUrl }).embedUrls).toEqual([]);
  });

  it('ignores a repeated failure report', () => {
    const state = fail(initial, youtube);
    expect(fail(state, youtube)).toBe(state);
  });

  it('marks a source that loaded, until it fails to play', () => {
    const confirmed = confirm(initial, peertube);
    expect(confirmed.availableUrls).toEqual([peertube.playUrl]);
    expect(confirm(confirmed, peertube)).toBe(confirmed);
    const failed = fail(confirmed, peertube);
    expect(failed.availableUrls).toEqual([]);
    expect(confirm(failed, peertube)).toBe(failed);
  });

  it('keeps playing the same source when the owner reorders the mirrors, and moves on when they remove it', () => {
    const state = fail(initial, youtube);
    expect(getPlayingSource(state, [youtube, file, peertube])).toBe(peertube);
    expect(getPlayingSource(state, [youtube, file])).toBe(file);
  });

  it('gives each source a status for the sources dialog', () => {
    const state = confirm(initial, peertube);
    expect(sources.map((source) => getSourceStatus(state, sources, source))).toEqual(['playing', 'online', 'unchecked']);
    expect(sources.map((source) => getSourceStatus(fail(state, youtube), sources, source))).toEqual(['offline', 'playing', 'unchecked']);
    expect(getSourceStatus(initial, sources, peertube, 'available')).toBe('online');
    expect(getSourceStatus(fail(initial, peertube), sources, peertube, 'available')).toBe('offline');
  });
});

describe('getPlayUrls', () => {
  const video = { playUrls: ['https://video.blender.org/master.m3u8'], viewsUrl: 'https://video.blender.org/views' };

  it('plays files at once, with their other addresses', () => {
    expect(getPlayUrls(file)).toEqual([file.playUrl]);
    expect(getPlayUrls({ ...file, alternativeUrls: ['https://gateway.example/sintel.mp4'] })).toEqual([file.playUrl, 'https://gateway.example/sintel.mp4']);
  });

  it('waits for a PeerTube server, plays what it lists, and leaves the rest to its embed', () => {
    expect(getPlayUrls(peertube)).toEqual([]);
    expect(getPlayUrls(peertube, 'available', video)).toEqual(video.playUrls);
    expect(getPlayUrls(peertube, 'available')).toBeUndefined();
    expect(getPlayUrls(peertube, 'unclear')).toBeUndefined();
    expect(getPlayUrls(peertube, 'unreachable')).toBeUndefined();
  });

  it('leaves other hosts to their embeds', () => {
    expect(getPlayUrls(youtube, 'available')).toBeUndefined();
  });
});
